import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useState, useEffect, useRef, useCallback } from 'react';
import { groupCallService, GroupParticipant } from '@/lib/group-call';
import { supabase } from '@/lib/supabase';
import * as Haptics from 'expo-haptics';

const MAX_GRID_COLS = 2;

export default function GroupCallScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const roomId = (params.roomId as string) || 'default-room';
  const callType = ((params.callType as string) || 'voice') as 'voice' | 'video';

  const [participants, setParticipants] = useState<GroupParticipant[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(callType === 'voice');
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'speaker'>('grid');

  const controlsOpacity = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hideControlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Join call on mount ──────────────────────────────────────────────────

  const joinCall = useCallback(async () => {
    const { data } = await supabase!.auth.getUser();
    const userId = data?.user?.id ?? 'anonymous';
    const handle = data?.user?.user_metadata?.handle ?? '@user';

    await groupCallService.join(roomId, userId, handle, callType, (event) => {
      switch (event.type) {
        case 'participant-joined':
        case 'stream-updated':
          setParticipants(groupCallService.getParticipants());
          break;
        case 'participant-left':
          setParticipants(groupCallService.getParticipants());
          break;
        case 'speaking-changed':
          if (event.isSpeaking) setActiveSpeakerId(event.userId);
          setParticipants(groupCallService.getParticipants());
          break;
        case 'error':
          console.error('[GroupCall] Error:', event.message);
          break;
      }
    });

    setIsJoining(false);
    timerRef.current = setInterval(() => setCallDuration((d) => d + 1), 1000);
  }, [roomId, callType]);

  useEffect(() => {
    joinCall();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      groupCallService.leave();
    };
  }, [joinCall]);

  // ── Controls auto-hide (video mode) ────────────────────────────────────

  const showControls = useCallback(() => {
    Animated.timing(controlsOpacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    if (hideControlsTimer.current) clearTimeout(hideControlsTimer.current);
    if (callType === 'video') {
      hideControlsTimer.current = setTimeout(() => {
        Animated.timing(controlsOpacity, { toValue: 0, duration: 500, useNativeDriver: true }).start();
      }, 4000);
    }
  }, [callType, controlsOpacity]);

  useEffect(() => { showControls(); }, [showControls]);

  // ── Formatters ──────────────────────────────────────────────────────────

  const formatDuration = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  // ── Actions ─────────────────────────────────────────────────────────────

  const handleMuteToggle = () => {
    const next = !isMuted;
    setIsMuted(next);
    groupCallService.toggleMute(next);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const handleVideoToggle = () => {
    const next = !isVideoOff;
    setIsVideoOff(next);
    groupCallService.toggleVideo(!next);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const handleEndCall = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await groupCallService.leave();
    router.replace('/(tabs)');
  };

  const handleViewModeToggle = () => {
    setViewMode((v) => (v === 'grid' ? 'speaker' : 'grid'));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // ── Participant tile ────────────────────────────────────────────────────

  const ParticipantTile = ({ participant, isLarge = false }: { participant: GroupParticipant; isLarge?: boolean }) => (
    <View style={[styles.tile, isLarge && styles.tileLarge, participant.isSpeaking && styles.tileSpeaking]}>
      <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.tileAvatar}>
        <Ionicons name="person" size={isLarge ? 48 : 28} color={Colors.primary} />
      </View>
      <View style={styles.tileInfo}>
        <Text style={styles.tileHandle} numberOfLines={1}>{participant.handle}</Text>
        <View style={styles.tileIcons}>
          {participant.isMuted && (
            <Ionicons name="mic-off" size={12} color={Colors.error} />
          )}
          {participant.isVideoOff && (
            <Ionicons name="videocam-off" size={12} color={Colors.textMuted} />
          )}
          {participant.isSpeaking && (
            <Ionicons name="volume-high" size={12} color={Colors.success} />
          )}
        </View>
      </View>
    </View>
  );

  // ── Layout ──────────────────────────────────────────────────────────────

  const allParticipants = participants;

  const speakerParticipant =
    viewMode === 'speaker'
      ? allParticipants.find((p) => p.userId === activeSpeakerId) ?? allParticipants[0]
      : null;

  const thumbnailParticipants =
    viewMode === 'speaker'
      ? allParticipants.filter((p) => p !== speakerParticipant)
      : allParticipants;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.roomLabel}>Room: {roomId}</Text>
          {!isJoining && (
            <Text style={styles.durationLabel}>{formatDuration(callDuration)}</Text>
          )}
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.headerBtn} onPress={handleViewModeToggle}>
            <Ionicons name={viewMode === 'grid' ? 'grid' : 'person'} size={18} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Video / participant grid */}
      <TouchableOpacity
        style={styles.videoArea}
        activeOpacity={1}
        onPress={showControls}
      >
        {isJoining ? (
          <View style={styles.joiningContainer}>
            <Ionicons name="people" size={64} color={Colors.primary} />
            <Text style={styles.joiningText}>Joining room...</Text>
            <Text style={styles.joiningSubtext}>{roomId}</Text>
          </View>
        ) : allParticipants.length === 0 ? (
          <View style={styles.joiningContainer}>
            <Ionicons name="people-outline" size={64} color={Colors.textMuted} />
            <Text style={styles.joiningText}>Waiting for others...</Text>
            <Text style={styles.joiningSubtext}>Share the room ID to invite participants</Text>
          </View>
        ) : viewMode === 'speaker' && speakerParticipant ? (
          <>
            <ParticipantTile participant={speakerParticipant} isLarge />
            <ScrollView
              horizontal
              style={styles.thumbnailRow}
              contentContainerStyle={styles.thumbnailContent}
              showsHorizontalScrollIndicator={false}
            >
              {thumbnailParticipants.map((p) => (
                <TouchableOpacity key={p.userId} onPress={() => setActiveSpeakerId(p.userId)}>
                  <ParticipantTile participant={p} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        ) : (
          <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
            <View style={styles.gridRow}>
              {allParticipants.map((p, idx) => (
                <View
                  key={p.userId}
                  style={[
                    styles.gridCell,
                    allParticipants.length === 1 && styles.gridCellFull,
                    allParticipants.length % 2 !== 0 && idx === allParticipants.length - 1 && styles.gridCellFull,
                  ]}
                >
                  <ParticipantTile participant={p} />
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </TouchableOpacity>

      {/* Controls */}
      <Animated.View
        style={[
          styles.controls,
          { paddingBottom: insets.bottom + Spacing.md, opacity: controlsOpacity },
        ]}
      >
        <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />

        {/* Participant count */}
        <View style={styles.participantCount}>
          <Ionicons name="people" size={14} color={Colors.textSecondary} />
          <Text style={styles.participantCountText}>
            {allParticipants.length} participant{allParticipants.length !== 1 ? 's' : ''}
          </Text>
        </View>

        {/* Control buttons */}
        <View style={styles.controlRow}>
          <TouchableOpacity
            style={[styles.controlBtn, isMuted && styles.controlBtnActive]}
            onPress={handleMuteToggle}
          >
            <Ionicons name={isMuted ? 'mic-off' : 'mic'} size={24} color={isMuted ? Colors.background : Colors.text} />
            <Text style={[styles.controlLabel, isMuted && styles.controlLabelActive]}>
              {isMuted ? 'Unmute' : 'Mute'}
            </Text>
          </TouchableOpacity>

          {callType === 'video' && (
            <TouchableOpacity
              style={[styles.controlBtn, isVideoOff && styles.controlBtnActive]}
              onPress={handleVideoToggle}
            >
              <Ionicons name={isVideoOff ? 'videocam-off' : 'videocam'} size={24} color={isVideoOff ? Colors.background : Colors.text} />
              <Text style={[styles.controlLabel, isVideoOff && styles.controlLabelActive]}>
                {isVideoOff ? 'Start Video' : 'Stop Video'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.controlBtn, isSharingScreen && styles.controlBtnScreen]}
            onPress={() => setIsSharingScreen((v) => !v)}
          >
            <Ionicons name="desktop-outline" size={24} color={isSharingScreen ? Colors.background : Colors.text} />
            <Text style={[styles.controlLabel, isSharingScreen && styles.controlLabelActive]}>
              {isSharingScreen ? 'Stop Share' : 'Share'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.endCallBtn} onPress={handleEndCall}>
            <Ionicons name="call" size={28} color={Colors.white} />
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

const TILE_SIZE = 160;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  roomLabel: { ...Typography.bodySmall, color: Colors.textSecondary },
  durationLabel: { ...Typography.h3, color: Colors.primary, marginTop: 2 },
  headerRight: { flexDirection: 'row', gap: Spacing.sm },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoArea: { flex: 1 },
  joiningContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  joiningText: { ...Typography.h3, color: Colors.text },
  joiningSubtext: { ...Typography.bodySmall, color: Colors.textMuted, textAlign: 'center' },
  grid: { padding: Spacing.sm },
  gridRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gridCell: { width: '48%' },
  gridCellFull: { width: '100%' },
  tile: {
    height: TILE_SIZE,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tileLarge: { flex: 1, height: undefined, minHeight: 300 },
  tileSpeaking: { borderColor: Colors.success, borderWidth: 2 },
  tileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  tileInfo: { alignItems: 'center', gap: 4 },
  tileHandle: { ...Typography.bodySmall, color: Colors.text, fontWeight: '600' },
  tileIcons: { flexDirection: 'row', gap: 4 },
  thumbnailRow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: TILE_SIZE + Spacing.sm * 2,
  },
  thumbnailContent: { padding: Spacing.sm, gap: Spacing.sm },
  controls: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    overflow: 'hidden',
  },
  participantCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: Spacing.sm,
    justifyContent: 'center',
  },
  participantCountText: { ...Typography.caption, color: Colors.textSecondary },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    alignItems: 'center',
  },
  controlBtn: {
    alignItems: 'center',
    gap: Spacing.xs,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    minWidth: 64,
  },
  controlBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  controlBtnScreen: { backgroundColor: Colors.warning, borderColor: Colors.warning },
  controlLabel: { ...Typography.caption, color: Colors.textSecondary },
  controlLabelActive: { color: Colors.background },
  endCallBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.error,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '135deg' }],
  },
});
