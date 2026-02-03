# AI Background Generation for Identity Cards

This document explains how to integrate AI-powered background generation using Replicate for the Identity Hub feature.

## Overview

The Identity Hub allows users to generate artistic, high-end backgrounds for their identity card QR codes using AI. This is powered by Replicate's FLUX Schnell model via MCP tools.

## Architecture

### Files Involved

- `app/identity-hub.tsx` - Main Identity Hub screen
- `lib/image-generator.ts` - Image generation utilities
- `components/IdentityCard.tsx` - Identity card component with QR code

### Flow

1. User selects an aesthetic style (Glassmorphism, Neon Cyber, etc.)
2. App triggers image generation via Replicate MCP
3. Generated image is downloaded and optionally processed
4. Image is uploaded to Supabase Storage
5. User's profile is updated with the new background URL

## Implementation Guide

### Step 1: Generate Background Image

When the user clicks "Customize BG" in the Identity Hub, call the Replicate MCP tool:

```typescript
// This should be implemented by the main agent using MCP tools
const prediction = await mcp__replicate__create_predictions({
  model: "black-forest-labs/flux-schnell",
  input: {
    prompt: AESTHETIC_PROMPTS[selectedAesthetic],
    width: 1080,
    height: 1920,
    output_format: "png",
    output_quality: 85
  }
});
```

### Step 2: Poll for Completion

```typescript
// Poll until the prediction is complete
let result = await mcp__replicate__get_predictions({
  prediction_id: prediction.id
});

while (result.status === 'starting' || result.status === 'processing') {
  await new Promise(resolve => setTimeout(resolve, 1000));
  result = await mcp__replicate__get_predictions({
    prediction_id: prediction.id
  });
}

if (result.status === 'succeeded') {
  const imageUrl = result.output; // URL to generated image
}
```

### Step 3: Upload to Supabase Storage

```typescript
// Download the generated image
const response = await fetch(imageUrl);
const blob = await response.blob();

// Upload to Supabase Storage
const fileName = `qr-backgrounds/${userId}/${Date.now()}.png`;
const { data, error } = await supabase.storage
  .from('user-assets')
  .upload(fileName, blob, {
    contentType: 'image/png',
    upsert: true,
  });

// Get public URL
const { data: { publicUrl } } = supabase.storage
  .from('user-assets')
  .getPublicUrl(fileName);
```

### Step 4: Update User Profile

```typescript
// Update user's qr_background_url
await supabase
  .from('users')
  .update({ qr_background_url: publicUrl })
  .eq('id', userId);
```

## Aesthetic Prompts

The following prompts are optimized for identity card backgrounds:

### Glassmorphism
```
abstract glassmorphic background with frosted glass effect, soft cyan and blue gradients,
transparent layers, modern minimalist design, smooth gradient, 1080x1920, high quality
```

### Neon Cyber
```
cyberpunk neon background, electric cyan and purple neon lights, futuristic city grid,
dark atmospheric, high tech aesthetic, abstract geometric patterns, 1080x1920, high quality
```

### Minimalist Slate
```
minimalist abstract background, clean geometric shapes, professional cyan and dark blue gradient,
modern corporate design, simple elegant, 1080x1920, high quality
```

### Abstract Waves
```
abstract liquid waves background, smooth flowing curves, cyan and blue colors,
dynamic fluid motion, elegant modern design, organic shapes, 1080x1920, high quality
```

### Cosmic Gradient
```
cosmic space background, nebula clouds, starfield, cyan and blue space colors,
ethereal atmosphere, deep space aesthetic, dreamy gradient, 1080x1920, high quality
```

## Supabase Setup

### Storage Bucket

Create a storage bucket named `user-assets` in your Supabase project:

```sql
-- Create storage bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('user-assets', 'user-assets', true);

-- Set up RLS policies
CREATE POLICY "Users can upload their own assets"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'user-assets' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Anyone can view user assets"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'user-assets');
```

### Database Schema

The `users` table already includes the `qr_background_url` field:

```sql
-- This is already in the schema
ALTER TABLE users ADD COLUMN IF NOT EXISTS qr_background_url TEXT;
```

## UI Implementation

### Identity Hub Screen

The Identity Hub provides:

1. **Identity Card Preview** - Shows the current QR card with background
2. **Aesthetic Selector** - Grid of aesthetic options with descriptions
3. **Generation Progress** - Loading state during generation
4. **Success Feedback** - Haptic and visual feedback on completion

### User Flow

1. Navigate to Identity Hub from Profile
2. View current identity card
3. Scroll to "AI Background Generator" section
4. Select an aesthetic style
5. Wait for generation (show spinner and status)
6. Preview updated card
7. Option to regenerate with different style

## Error Handling

```typescript
try {
  // Generate image
  const prediction = await generateBackground(aesthetic);

  if (prediction.status === 'failed') {
    throw new Error(prediction.error || 'Generation failed');
  }

  // Upload and update
  const publicUrl = await uploadToStorage(prediction.output, userId);
  await updateUser({ qr_background_url: publicUrl });

  // Success feedback
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  Alert.alert('Success', 'Your background has been updated!');

} catch (error) {
  console.error('Background generation error:', error);
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  Alert.alert('Error', 'Failed to generate background. Please try again.');
}
```

## Performance Considerations

### Image Size Optimization

- Generated images are 1080x1920 at 85% quality
- File sizes typically 200-500KB
- Consider compression before upload if needed

### Generation Time

- FLUX Schnell typically takes 3-8 seconds
- Show clear loading state to user
- Use optimistic updates where possible

### Caching

- Store generated backgrounds in Supabase Storage
- Cache URLs locally to avoid re-fetching
- Consider CDN for faster global delivery

## Testing

### Manual Testing Checklist

- [ ] Generate each aesthetic style
- [ ] Verify images display correctly in Identity Card
- [ ] Check image uploads to Supabase Storage
- [ ] Confirm profile updates with new URL
- [ ] Test error states (network failure, generation failure)
- [ ] Verify haptic feedback on all actions
- [ ] Test on both iOS and Android
- [ ] Check image quality on different screen sizes

### Edge Cases

1. **Network failure during generation** - Show retry option
2. **Supabase storage full** - Show storage limit message
3. **Invalid image URL** - Fallback to default background
4. **Concurrent generations** - Prevent multiple simultaneous requests

## Future Enhancements

1. **Custom Prompts** - Allow users to enter their own prompts
2. **Style Variations** - Generate multiple variations per aesthetic
3. **Background Library** - Save and reuse previous backgrounds
4. **Sharing** - Share generated backgrounds with other users
5. **Animations** - Animated backgrounds using Lottie or video
6. **AR Preview** - Preview background in AR before applying

## Troubleshooting

### Generation Times Out

- Increase polling timeout
- Check Replicate API status
- Verify MCP connection

### Image Not Displaying

- Check Supabase Storage URL is public
- Verify image format is supported (PNG/WebP)
- Check for CORS issues

### Upload Fails

- Verify Supabase credentials
- Check storage bucket exists and is public
- Ensure user has upload permissions

## Related Files

- `components/IdentityCard.tsx` - Card component
- `components/VerifiedBadge.tsx` - Verification badge
- `lib/image-generator.ts` - Generation utilities
- `lib/database.types.ts` - Database types
- `hooks/useUser.ts` - User data hook

## Support

For issues or questions:
1. Check Replicate MCP documentation
2. Review Supabase Storage docs
3. Check application logs for errors
4. Test with different aesthetic styles
