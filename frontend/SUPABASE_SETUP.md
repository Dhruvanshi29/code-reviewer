# Supabase Authentication Setup Guide

## Overview
This guide will help you set up Supabase authentication for the CodeSpectra AI application.

## Prerequisites
- A Supabase account (create at [supabase.com](https://supabase.com))
- Node.js and npm installed

## Step-by-Step Setup

### 1. Create a Supabase Project
1. Go to [supabase.com](https://supabase.com)
2. Sign up or log in
3. Click "New Project"
4. Fill in the project details:
   - Project name: `codespectra-ai`
   - Database password: (create a strong password)
   - Region: Choose closest to your users
   - Pricing plan: Free tier is sufficient for development
5. Wait for the project to be created (takes ~2 minutes)

### 2. Get Your Project Credentials
1. Go to your project dashboard
2. Click on "Settings" (gear icon) in the left sidebar
3. Click on "API" in the left menu
4. Copy the following values:
   - **Project URL**: Looks like `https://your-project.supabase.co`
   - **anon/public key**: Starts with `eyJ...` (this is your anon key)

### 3. Configure Environment Variables
1. Open the `frontend/.env.local` file
2. Update the Supabase configuration:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

Replace the placeholder values with your actual credentials.

### 4. Enable Email Authentication
1. In your Supabase project dashboard, go to "Authentication" → "Providers"
2. Make sure "Email" is enabled
3. Go to "Authentication" → "Settings"
4. Configure email templates if desired
5. Set "Email confirmation" to required (optional)

### 5. Test the Setup
1. Start the development server:
   ```bash
   cd frontend
   npm run dev
   ```

2. Open the application in your browser
3. Click "Sign In" button
4. You should now see the authentication modal
5. Try signing up with a test email

## Troubleshooting

### Common Issues

#### 1. "Supabase Not Configured" Error
**Solution**: Make sure you've updated the `.env.local` file with valid credentials and restart the dev server.

#### 2. Network Errors
**Solutions**:
- Check your internet connection
- Verify the Supabase URL is correct
- Check if Supabase is experiencing downtime

#### 3. Authentication Fails
**Solutions**:
- Verify your email and password are correct
- Check if email confirmation is required and complete it
- Check browser console for detailed error messages

#### 4. CORS Errors
**Solution**: This is usually handled by Supabase's default CORS settings. If you encounter CORS issues:
1. Go to Supabase dashboard → Authentication → Settings
2. Add your development URL to "Site URL"
3. Add your production URL to "Redirect URLs"

## Security Best Practices

1. **Never commit credentials**: The `.env.local` file is in `.gitignore` - keep it that way
2. **Use environment-specific configs**: 
   - `.env.local` for local development
   - `.env.production` for production
3. **Rotate keys regularly**: Generate new keys periodically
4. **Use environment variables in production**: Don't hardcode values

## Production Deployment

### For Vercel/Netlify
1. Go to your project settings
2. Find "Environment Variables" section
3. Add:
   - `VITE_SUPABASE_URL` = your project URL
   - `VITE_SUPABASE_ANON_KEY` = your anon key

### For Render
1. Go to your service settings
2. Add environment variables in the "Environment" tab
3. Redeploy the service

## Support
- Supabase Documentation: https://supabase.com/docs
- Supabase Community: https://supabase.com/community
- CodeSpectra AI Support: Check the main README

## Additional Resources
- [Supabase Auth Guide](https://supabase.com/docs/guides/auth)
- [React Supabase Integration](https://supabase.com/docs/guides/getting-started/tutorials/with-react)
- [Environment Variables Best Practices](https://12factor.net/config)
