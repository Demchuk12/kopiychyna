/** Supabase cloud project. Filled in at deployment; the publishable key is public by design. */
export const environment = {
  supabaseUrl: 'https://mwwwrxemcfiypcqbqkxi.supabase.co',
  supabaseAnonKey: 'sb_publishable_mBj_BgRk659GE2YgVMVTAw_Hg_bwXxd',
  /** Web Push key pair's public half (VAPID); the private half is a `notify` function secret. */
  vapidPublicKey:
    'BGTzZIZEfkyfKxbLmqBKryfFyF38hPXvYnUp4rIBz9AuBJj7zvyuNp718c9eBnSo2WMS3LoQiijMDfX5S7grdPQ',
  passwordSignIn: false,
};
