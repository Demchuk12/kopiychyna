/** Local Supabase stack (`npm run db:start`). The anon key is public by design. */
export const environment = {
  supabaseUrl: 'http://127.0.0.1:55321',
  supabaseAnonKey:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0',
  /** Local Google sign-in needs an OAuth client; dev and e2e sign in with a password instead. */
  /** Web Push key pair's public half (VAPID); the private half is a `notify` function secret. */
  vapidPublicKey:
    'BGTzZIZEfkyfKxbLmqBKryfFyF38hPXvYnUp4rIBz9AuBJj7zvyuNp718c9eBnSo2WMS3LoQiijMDfX5S7grdPQ',
  passwordSignIn: true,
};
