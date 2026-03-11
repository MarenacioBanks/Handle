export interface User {
  id: string;
  handle: string;
  name: string;
  avatar?: string;
  email?: string;
  phone?: string;
  isActive?: boolean;
}

export interface Message {
  id: string;
  fromHandle: string;
  toHandle: string;
  content: string;
  timestamp: Date;
  type: 'text' | 'ping' | 'media';
  status?: 'sent' | 'delivered' | 'read';
}

export interface Ping {
  id: string;
  fromHandle: string;
  toHandle: string;
  status: string;
  timestamp: Date;
  read: boolean;
}

export interface Post {
  id: string;
  handle: string;
  content: string;
  mediaUrl?: string;
  timestamp: Date;
  likes: number;
  comments: number;
  hashtags: string[];
}

export interface ChatThread {
  id: string;
  handle: string;
  avatar?: string;
  lastMessage: string;
  timestamp: Date;
  unread: number;
}

export interface Email {
  id: string;
  from: string;
  subject: string;
  preview: string;
  timestamp: Date;
  read: boolean;
}

export interface CallActivity {
  id: string;
  callerHandle: string;
  callerName: string;
  callType: 'voice' | 'video';
  status: 'incoming' | 'active' | 'ended' | 'missed';
  duration?: number;
  timestamp: Date;
  transcript?: string;
}

export interface CommunicationActivity {
  id: string;
  type: 'call' | 'email' | 'chat';
  handle: string;
  status: 'active' | 'unread' | 'missed' | 'read';
  preview: string;
  timestamp: Date;
  callType?: 'voice' | 'video';
}

export interface TranscriptEntry {
  id: string;
  speaker: string;
  text: string;
  timestamp: Date;
}
