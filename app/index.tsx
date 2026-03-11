import { Redirect } from 'expo-router';
import { useUser } from '@/hooks/useUser';

export default function Index() {
  const { user, isLoading } = useUser();

  // Show loading state while checking auth
  if (isLoading) {
    return null;
  }

  // Redirect based on auth status
  if (user) {
    // Check if user has completed onboarding (has a custom handle)
    const hasCompletedOnboarding = user.handle && !user.handle.startsWith('user_');
    
    if (hasCompletedOnboarding) {
      // User is authenticated and has completed onboarding, go to main app
      return <Redirect href="/(tabs)" />;
    } else {
      // User needs to complete onboarding
      return <Redirect href="/(auth)/onboarding" />;
    }
  } else {
    // User is not authenticated, start onboarding flow
    return <Redirect href="/(auth)/onboarding" />;
  }
}



