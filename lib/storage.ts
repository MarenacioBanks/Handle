import { supabase, isSupabaseConfigured } from './supabase';
import { logger } from './logger';

export type MediaType = 'image' | 'voice' | 'video' | 'file';

export interface UploadResult {
  url: string;
  path: string;
  type: MediaType;
  size: number;
  mimeType: string;
}

/**
 * Storage Service for Media Uploads
 * Handles image, voice, video, and file uploads to Supabase Storage
 */
class StorageService {
  private readonly BUCKET_NAME = 'chat-media';

  /**
   * Initialize storage bucket (call once on app start)
   */
  async initializeBucket(): Promise<void> {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('[Storage] Unavailable — Supabase not configured');
      return;
    }

    try {
      // Check if bucket exists
      const { data: buckets } = await supabase.storage.listBuckets();
      const bucketExists = buckets?.some((b) => b.name === this.BUCKET_NAME);

      if (!bucketExists) {
        // Create bucket if it doesn't exist
        const { error } = await supabase.storage.createBucket(this.BUCKET_NAME, {
          public: false, // Private bucket, requires authentication
          fileSizeLimit: 52428800, // 50MB limit
        });

        if (error) {
          console.error('[Storage] Error creating bucket:', error);
        } else {
          logger.info('[Storage] Bucket created successfully');
        }
      }
    } catch (error) {
      console.error('[Storage] Error initializing bucket:', error);
    }
  }

  /**
   * Upload image to storage
   */
  async uploadImage(uri: string, userId: string): Promise<UploadResult | null> {
    return this.uploadMedia(uri, userId, 'image', 'image/jpeg');
  }

  /**
   * Upload voice recording to storage
   */
  async uploadVoice(uri: string, userId: string): Promise<UploadResult | null> {
    return this.uploadMedia(uri, userId, 'voice', 'audio/m4a');
  }

  /**
   * Upload video to storage
   */
  async uploadVideo(uri: string, userId: string): Promise<UploadResult | null> {
    return this.uploadMedia(uri, userId, 'video', 'video/mp4');
  }

  /**
   * Upload generic file to storage
   */
  async uploadFile(uri: string, userId: string, mimeType: string): Promise<UploadResult | null> {
    return this.uploadMedia(uri, userId, 'file', mimeType);
  }

  /**
   * Generic media upload function
   */
  private async uploadMedia(
    uri: string,
    userId: string,
    type: MediaType,
    mimeType: string
  ): Promise<UploadResult | null> {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('[Storage] Upload unavailable — Supabase not configured');
      return null;
    }

    try {
      // Fetch the file as blob
      const response = await fetch(uri);
      const blob = await response.blob();
      const size = blob.size;

      // Generate unique filename
      const timestamp = Date.now();
      const randomId = Math.random().toString(36).substring(2, 15);
      const extension = this.getExtensionFromMimeType(mimeType);
      const filename = `${userId}/${type}/${timestamp}_${randomId}.${extension}`;

      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from(this.BUCKET_NAME)
        .upload(filename, blob, {
          contentType: mimeType,
          upsert: false,
        });

      if (error) {
        console.error('[Storage] Upload error:', error);
        return null;
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from(this.BUCKET_NAME)
        .getPublicUrl(data.path);

      return {
        url: urlData.publicUrl,
        path: data.path,
        type,
        size,
        mimeType,
      };
    } catch (error) {
      console.error('[Storage] Error uploading media:', error);
      return null;
    }
  }

  /**
   * Delete media from storage
   */
  async deleteMedia(path: string): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) {
      console.warn('[Storage] Delete unavailable — Supabase not configured');
      return false;
    }

    try {
      const { error } = await supabase.storage.from(this.BUCKET_NAME).remove([path]);

      if (error) {
        console.error('[Storage] Delete error:', error);
        return false;
      }

      return true;
    } catch (error) {
      console.error('[Storage] Error deleting media:', error);
      return false;
    }
  }

  /**
   * Get signed URL for private media (expires in 1 hour)
   */
  async getSignedUrl(path: string, expiresIn: number = 3600): Promise<string | null> {
    if (!isSupabaseConfigured || !supabase) {
      return null;
    }

    try {
      const { data, error } = await supabase.storage
        .from(this.BUCKET_NAME)
        .createSignedUrl(path, expiresIn);

      if (error) {
        console.error('[Storage] Signed URL error:', error);
        return null;
      }

      return data.signedUrl;
    } catch (error) {
      console.error('[Storage] Error getting signed URL:', error);
      return null;
    }
  }

  /**
   * Get file extension from MIME type
   */
  private getExtensionFromMimeType(mimeType: string): string {
    const mimeMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/webp': 'webp',
      'audio/m4a': 'm4a',
      'audio/mp3': 'mp3',
      'audio/wav': 'wav',
      'audio/mpeg': 'mp3',
      'video/mp4': 'mp4',
      'video/quicktime': 'mov',
      'application/pdf': 'pdf',
    };

    return mimeMap[mimeType] || 'bin';
  }

  /**
   * Convert base64 to Blob
   */
  private base64ToBlob(base64: string, mimeType: string): Blob {
    // Decode base64 string
    const binaryString = typeof atob !== 'undefined' 
      ? atob(base64) 
      : Buffer.from(base64, 'base64').toString('binary');
    
    const byteNumbers = new Array(binaryString.length);

    for (let i = 0; i < binaryString.length; i++) {
      byteNumbers[i] = binaryString.charCodeAt(i);
    }

    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
  }

  /**
   * Get storage usage for a user
   */
  async getUserStorageUsage(userId: string): Promise<number> {
    if (!isSupabaseConfigured || !supabase) {
      return 0;
    }

    try {
      const { data, error } = await supabase.storage
        .from(this.BUCKET_NAME)
        .list(`${userId}/`, {
          limit: 1000,
        });

      if (error || !data) {
        return 0;
      }

      // Sum up file sizes
      const totalSize = data.reduce((sum, file) => {
        return sum + (file.metadata?.size || 0);
      }, 0);

      return totalSize;
    } catch (error) {
      console.error('[Storage] Error getting storage usage:', error);
      return 0;
    }
  }
}

export const storageService = new StorageService();
