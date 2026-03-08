import React, { createContext, useState, useEffect, useContext } from 'react';
import { Session, User } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import * as QueryParams from 'expo-auth-session/build/QueryParams';
import { supabase } from '../services/supabase';

// Required for Android to securely close the browser window after auth
WebBrowser.maybeCompleteAuthSession();

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';

/** Call get-profile edge function so backend creates wallet if missing (e.g. new Google user). */
async function ensureProfileForSession(accessToken: string): Promise<void> {
  if (!SUPABASE_URL) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/get-profile`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      console.warn('ensureProfile get-profile response:', res.status);
    }
  } catch (e) {
    console.warn('ensureProfile failed:', e);
  }
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, metadata?: { nickname?: string; showOnLeaderboard?: boolean }) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      if (session?.access_token) {
        ensureProfileForSession(session.access_token);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      console.log('🔄 Auth state changed:', _event, session?.user?.email);
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
      // New Google (or any) user may not have a wallet yet; get-profile creates it if missing
      if (session?.access_token) {
        ensureProfileForSession(session.access_token);
      }
    });

    // Listen for deep link URL events (OAuth callback when opened from system browser / email link)
    const handleDeepLink = async ({ url }: { url: string }) => {
      console.log('🔗 Deep link received:', url);
      if (!url.includes('access_token') && !url.includes('#')) return;
      try {
        const { params, errorCode } = QueryParams.getQueryParams(url);
        if (errorCode) {
          console.error('Deep link auth error:', errorCode);
          return;
        }
        if (params.access_token) {
          const { error } = await supabase.auth.setSession({
            access_token: params.access_token,
            refresh_token: params.refresh_token ?? undefined,
          });
          if (error) console.error('❌ Session error:', error);
          else console.log('✅ Session set from deep link');
        }
      } catch (err) {
        console.error('❌ Error processing deep link:', err);
      }
    };

    // Add event listener for deep links
    const linkingSubscription = Linking.addEventListener('url', handleDeepLink);

    // Check if app was opened with a deep link
    Linking.getInitialURL().then((url) => {
      if (url) {
        console.log('🔗 Initial URL:', url);
        handleDeepLink({ url });
      }
    });

    return () => {
      subscription.unsubscribe();
      linkingSubscription.remove();
    };
  }, []);

  const signUp = async (email: string, password: string, metadata?: { nickname?: string; showOnLeaderboard?: boolean }) => {
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: metadata || {},
        },
      });

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err.message || 'An error occurred during sign up' };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err.message || 'An error occurred during sign in' };
    }
  };

  const createSessionFromUrl = async (url: string): Promise<void> => {
    const { params, errorCode } = QueryParams.getQueryParams(url);
    if (errorCode) {
      console.error('OAuth callback error:', errorCode);
      throw new Error(errorCode);
    }
    const { access_token, refresh_token } = params;
    if (!access_token) return;

    const { error } = await supabase.auth.setSession({
      access_token,
      refresh_token: refresh_token ?? undefined,
    });
    if (error) throw error;
  };

  const signInWithGoogle = async () => {
    try {
      // In Expo Go (appOwnership === 'expo') redirect is exp://IP:port/--/... and changes per network.
      // In development build or standalone we use custom scheme so redirect is stable: betting://auth/callback
      const isExpoGo = Constants.appOwnership === 'expo';
      const redirectUrl = isExpoGo
        ? makeRedirectUri({ path: '/auth/callback' })
        : makeRedirectUri({ scheme: 'betting', path: 'auth/callback' });

      console.log('OAuth redirect URL:', redirectUrl);
      if (isExpoGo) {
        console.warn(
          'Expo Go: Copy the URL above into Supabase Dashboard → Auth → URL Configuration → Redirect URLs. OAuth in Expo Go is not fully supported; use a development build for reliable Google Sign-In.'
        );
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        },
      });

      if (error) {
        console.error('❌ OAuth initialization error:', error);
        return { error: error.message };
      }

      if (!data?.url) {
        console.error('❌ No OAuth URL received from Supabase');
        return { error: 'Failed to get OAuth URL from Supabase' };
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

      if (result.type === 'success' && result.url) {
        await createSessionFromUrl(result.url);
        return { error: null };
      }

      if (result.type === 'cancel' || result.type === 'dismiss') {
        return { error: null };
      }

      console.log('Auth result:', result.type);
      return { error: null };
    } catch (err: any) {
      console.error('❌ Google sign in error:', err);
      return { error: err.message || 'An error occurred during Google sign in' };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const value = {
    user,
    session,
    loading,
    signUp,
    signIn,
    signInWithGoogle,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};



