import { demoBooks } from './demo-books';
import { createDemoClient, nextDue } from './demo-client';

const NOW = new Date(2026, 11, 22, 12);

describe('demo books', () => {
  const setUp = (now = NOW) => createDemoClient(demoBooks('en', now));

  const balances = async (client: ReturnType<typeof setUp>) => {
    const { data } = await client.from('envelope_balances').select('envelope_id, balance');
    return new Map((data ?? []).map((row) => [row['envelope_id'], row['balance'] as number]));
  };

  it('never overspends an envelope or an account, or dates an entry in the future, on any day of a month', async () => {
    for (const day of [1, 2, 12, 28, 31]) {
      const now = new Date(2026, 11, day, 12);
      const client = setUp(now);
      const { data } = await client.from('account_balances').select('account_id, balance');
      const accounts = (data ?? []).map((row) => row['balance'] as number);
      for (const balance of [...(await balances(client)).values(), ...accounts]) {
        expect(balance).toBeGreaterThanOrEqual(0);
      }
      const { incomes, expenses } = demoBooks('uk', now);
      const last = `2026-12-${String(day).padStart(2, '0')}`;
      expect(incomes.every((row) => (row['received_on'] as string) <= last)).toBe(true);
      expect(expenses.every((row) => (row['spent_on'] as string) <= last)).toBe(true);
    }
  });

  it('leaves part of the latest income to distribute, and refuses more than is left', async () => {
    const client = setUp();
    const { data } = await client.from('income_balances').select('*').gt('remaining', 0);
    expect(data).toHaveLength(1);
    const [{ income_id, remaining }] = data as { income_id: string; remaining: number }[];
    const line = { income_id, to_envelope_id: 'demo-envelope-5', currency_from: 'UAH' };

    const tooMuch = remaining + 1;
    const refused = await client
      .from('allocations')
      .insert([{ ...line, amount_from: tooMuch, amount_to: tooMuch }]);
    expect(refused.error?.message).toBe('over_allocated');

    const before = (await balances(client)).get('demo-envelope-5')!;
    await client
      .from('allocations')
      .insert([{ ...line, amount_from: remaining, amount_to: remaining }]);
    expect((await balances(client)).get('demo-envelope-5')).toBe(before + remaining);
    expect((await client.from('income_balances').select('*').gt('remaining', 0)).data).toEqual([]);
  });

  it('deletes an income with its distribution', async () => {
    const client = setUp();
    await client.from('incomes').delete().eq('id', 'demo-income-2026-12-0');
    const { data } = await client
      .from('allocations')
      .select('*')
      .eq('income_id', 'demo-income-2026-12-0');
    expect(data).toEqual([]);
  });

  it('keeps the currency of an envelope that has entries', async () => {
    const client = setUp();
    const { error } = await client
      .from('envelopes')
      .upsert({ id: 'demo-envelope-0', currency: 'EUR' });
    expect(error?.message).toBe('currency_locked');
  });

  it('records a due payment once and moves it on', async () => {
    const client = setUp();
    const args = {
      p_id: 'demo-recurring-0',
      p_due: '2026-12-22',
      p_entry_id: 'paid',
      p_amount: 35_000,
      p_on: '2026-12-22',
      p_account_id: null,
    };
    expect((await client.rpc('record_recurring', args)).error).toBeNull();
    const { data } = await client.from('expenses').select('*').eq('id', 'paid');
    expect(data).toMatchObject([{ envelope_id: 'demo-envelope-1', note: 'Internet' }]);
    expect((await client.rpc('record_recurring', args)).error?.message).toBe('already_settled');
  });

  it('answers what needs the server with its own code', async () => {
    expect((await setUp().rpc('create_invite')).error?.message).toBe('demo_unavailable');
  });
});

describe('nextDue', () => {
  it('repeats the first date’s day, cut to shorter months', () => {
    expect(nextDue('2026-01-31', 'monthly', '2026-01-31')).toBe('2026-02-28');
    expect(nextDue('2026-01-31', 'monthly', '2026-02-28')).toBe('2026-03-31');
    expect(nextDue('2026-12-05', 'monthly', '2026-12-05')).toBe('2027-01-05');
    expect(nextDue('2026-12-28', 'weekly', '2026-12-28')).toBe('2027-01-04');
    expect(nextDue('2024-02-29', 'yearly', '2024-02-29')).toBe('2025-02-28');
  });
});
