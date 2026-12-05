# Password recovery rollout

Do not merge this branch until the project's Supabase Auth settings below
are in place and the mail flow is verified on a dedicated non-admin test account.

1. Confirm or enable production SMTP delivery for customers. Supabase's
   default sender is limited to project team addresses.
2. In Authentication → URL Configuration, verify the Site URL and exact
   approved Nexora hosts. Remove untrusted or broad wildcard entries only
   after checking existing sign-up and other flows. The form sends the exact
   production origin https://nexora3d.pages.dev, never a caller-supplied URL.
3. In Authentication → Email Templates → Reset Password, replace the reset
   template with the following code-only template. No ConfirmationURL,
   RedirectTo, or other link containing a credential.

   Subject: Your Nexora password reset code

   ```html
   <h2>Your Nexora password reset code</h2>
   <p>Enter this one-time code in the password recovery form on nexora3d.pages.dev:</p>
   <p><strong>{{ .Token }}</strong></p>
   <p>If you did not request a reset, ignore this email. Do not share this code with anyone.</p>
   ```

4. Keep Supabase's server-side CAPTCHA and recovery rate limits enabled.
   Confirm the OTP is short-lived and single-use. Verify both legitimate
   recovery and rejection for expired/invalid codes, using only a dedicated
   customer test account. Verify existing login and sign-up still work.
   Do not store or copy live recovery codes into logs.
5. Review the admin's separate MFA and privileged access policy. Account
   recovery does not assign a store-admin role; MFA for privileged operations
   is a separate protection.
