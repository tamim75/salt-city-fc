# Setup

About 15 minutes. You need a free Supabase account and this repository on GitHub.

## 1. Create the database

1. Create a project at supabase.com.
2. Open `supabase/schema.sql`. At the bottom, replace each `@example.com` email with that member's real email, in lowercase.
3. In Supabase, open **SQL Editor**, paste the whole file and run it.

## 2. Sign-in settings

In Supabase, go to **Authentication > Sign In / Providers > Email**:

- Keep **Email** turned on.
- Turn **Confirm email** off. Members sign in with their squad email, so there is no confirmation email to click.

Then **Authentication > URL Configuration**: set **Site URL** to your GitHub Pages address (step 4), so password reset links come back to the site.

## 3. Connect the site

In Supabase, open **Project Settings > Data API** for the Project URL and **Project Settings > API Keys** for the publishable key. Put both in `js/config.js`:

```js
window.SCFC_CONFIG = {
  supabaseUrl: 'https://YOUR-PROJECT.supabase.co',
  supabaseAnonKey: 'sb_publishable_...',
  starterSalt: 'pick-any-random-words',
};
```

Both values are public by design. Never put a secret or service_role key here.

## 4. Publish on GitHub Pages

1. On GitHub, open the repository **Settings > Pages**.
2. Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. GitHub Pages on a free account needs the repository to be public. The database stays private: only signed-in squad members can read or write it.

## How sign-in works

- Only emails on the squad list get in. Anyone else sees "not on the squad list".
- A member without a password signs in by typing their email. Right after, the site asks them to add a password.
- Once a password is set, that email needs the password. "Forgot password" sends a reset link.
- Admins add, edit and remove members in **Profile > Admin tools > Manage members**. New players can also join through a nomination: members vote, then an admin approves.

## Known limits

- Votes on nominations are hidden in the app, but a member who reads the database directly could see them.
- Nominations close 3 days after they open, the next time someone opens the app.
