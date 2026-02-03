import { Redirect } from 'expo-router';

export default function Index() {
  // TODO: Check auth status and redirect accordingly once Supabase is connected
  // For now, always redirect to login
  return <Redirect href="/(auth)/login" />;
}
