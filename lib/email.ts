import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export type SendEmailArgs = {
  to: string;
  subject: string;
  text: string;
  from?: string;
  replyTo?: string;
};

export async function sendEmail(args: SendEmailArgs): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Cloud backend not configured');
  }

  const { error } = await supabase.functions.invoke('send-email', {
    body: {
      to: args.to,
      subject: args.subject,
      text: args.text,
      from: args.from,
      reply_to: args.replyTo,
    },
  });

  if (error) {
    throw new Error(error.message);
  }
}
