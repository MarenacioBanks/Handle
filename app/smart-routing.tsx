import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  TextInput,
} from 'react-native';
import { Colors, Spacing, Typography, BorderRadius } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { safeBack } from '@/lib/routes';
import { useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { useTextGeneration } from '@fastshot/ai';

interface RoutingRule {
  id: string;
  name: string;
  condition: string;
  action: string;
  priority: number;
  active: boolean;
  color: string;
}

interface RoutingNode {
  id: string;
  type: 'source' | 'filter' | 'action' | 'destination';
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  connections: string[];
}

const MOCK_RULES: RoutingRule[] = [
  {
    id: '1',
    name: 'DND Active',
    condition: 'After 10 PM',
    action: 'Block all except family',
    priority: 1,
    active: true,
    color: Colors.warningAmber,
  },
  {
    id: '2',
    name: 'Work Hours Filter',
    condition: '9 AM - 5 PM weekdays',
    action: 'Route to Business inbox',
    priority: 2,
    active: true,
    color: Colors.businessGreen,
  },
  {
    id: '3',
    name: 'VIP Fast Lane',
    condition: 'From contacts tagged VIP',
    action: 'Instant notify + sound',
    priority: 3,
    active: true,
    color: Colors.primary,
  },
];

const ROUTING_NODES: RoutingNode[] = [
  {
    id: 'source',
    type: 'source',
    label: 'Incoming Ping',
    icon: 'notifications',
    color: Colors.primary,
    connections: ['filter1'],
  },
  {
    id: 'filter1',
    type: 'filter',
    label: 'DND Check',
    icon: 'moon',
    color: Colors.warningAmber,
    connections: ['filter2', 'blocked'],
  },
  {
    id: 'filter2',
    type: 'filter',
    label: 'VIP Check',
    icon: 'star',
    color: Colors.securityGreen,
    connections: ['action1', 'filter3'],
  },
  {
    id: 'filter3',
    type: 'filter',
    label: 'Time Check',
    icon: 'time',
    color: Colors.primary,
    connections: ['action2', 'action3'],
  },
  {
    id: 'action1',
    type: 'action',
    label: 'High Priority',
    icon: 'flash',
    color: Colors.securityGreen,
    connections: ['dest1'],
  },
  {
    id: 'action2',
    type: 'action',
    label: 'Business',
    icon: 'briefcase',
    color: Colors.businessGreen,
    connections: ['dest1'],
  },
  {
    id: 'action3',
    type: 'action',
    label: 'Personal',
    icon: 'person',
    color: Colors.personalBlue,
    connections: ['dest1'],
  },
  {
    id: 'blocked',
    type: 'destination',
    label: 'Filtered',
    icon: 'ban',
    color: Colors.error,
    connections: [],
  },
  {
    id: 'dest1',
    type: 'destination',
    label: 'Inbox',
    icon: 'mail',
    color: Colors.success,
    connections: [],
  },
];

export default function SmartRoutingDashboard() {
  const insets = useSafeAreaInsets();
  const [rules, setRules] = useState(MOCK_RULES);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [ruleInput, setRuleInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showOverrides, setShowOverrides] = useState(false);

  // Animation refs
  const flowAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.5)).current;

  const { generateText } = useTextGeneration();

  useEffect(() => {
    // Flowing animation for routing paths
    Animated.loop(
      Animated.sequence([
        Animated.timing(flowAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(flowAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0.5,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [flowAnim, glowAnim, pulseAnim]);

  const handleGenerateRule = async () => {
    if (!ruleInput.trim()) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsGenerating(true);

    try {
      const prompt = `Convert this natural language rule into a structured routing rule: "${ruleInput}".
      Return a JSON with: name (short), condition (when), action (what happens). Keep it concise.`;

      await generateText(prompt);

      // Parse AI response and create new rule
      const newRule: RoutingRule = {
        id: Date.now().toString(),
        name: `Custom Rule ${rules.length + 1}`,
        condition: ruleInput,
        action: 'AI Generated Action',
        priority: rules.length + 1,
        active: true,
        color: Colors.primary,
      };

      setRules([...rules, newRule]);
      setRuleInput('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('Error generating rule:', error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleRule = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setRules(
      rules.map((rule) =>
        rule.id === id ? { ...rule, active: !rule.active } : rule
      )
    );
  };

  const handleNodePress = (nodeId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedNode(selectedNode === nodeId ? null : nodeId);
  };

  const renderNode = (node: RoutingNode) => {
    const isSelected = selectedNode === node.id;

    return (
      <TouchableOpacity
        key={node.id}
        style={[
          styles.node,
          { borderColor: node.color },
          isSelected && { borderWidth: 2, backgroundColor: node.color + '20' },
        ]}
        onPress={() => handleNodePress(node.id)}
      >
        <Animated.View
          style={[
            styles.nodeGlow,
            {
              backgroundColor: node.color,
              opacity: isSelected ? glowAnim : 0,
            },
          ]}
        />
        <View style={[styles.nodeIcon, { backgroundColor: node.color + '30' }]}>
          <Ionicons name={node.icon} size={20} color={node.color} />
        </View>
        <Text style={styles.nodeLabel}>{node.label}</Text>
        <Text style={styles.nodeType}>{node.type}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => safeBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Smart Routing</Text>
        <TouchableOpacity
          onPress={() => setShowOverrides(!showOverrides)}
          style={styles.overrideButton}
        >
          <Ionicons
            name={showOverrides ? 'shield-checkmark' : 'shield'}
            size={24}
            color={Colors.securityGreen}
          />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* AI Rule Builder */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="sparkles" size={16} color={Colors.primary} />
              <Text style={styles.cardTitle}>AI RULE BUILDER</Text>
            </View>
          </View>

          <Text style={styles.helperText}>
            Type a rule in plain English. Example: &quot;Only allow family calls after 8 PM&quot;
          </Text>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.ruleInput}
              placeholder="Describe your routing rule..."
              placeholderTextColor={Colors.textMuted}
              value={ruleInput}
              onChangeText={setRuleInput}
              multiline
              maxLength={200}
            />
            <TouchableOpacity
              style={[
                styles.generateButton,
                (!ruleInput.trim() || isGenerating) && styles.generateButtonDisabled,
              ]}
              onPress={handleGenerateRule}
              disabled={!ruleInput.trim() || isGenerating}
            >
              {isGenerating ? (
                <Animated.View style={{ transform: [{ rotate: '45deg' }] }}>
                  <Ionicons name="sync" size={20} color={Colors.background} />
                </Animated.View>
              ) : (
                <Ionicons name="rocket" size={20} color={Colors.background} />
              )}
              <Text style={styles.generateButtonText}>
                {isGenerating ? 'Generating...' : 'Generate'}
              </Text>
            </TouchableOpacity>
          </View>
        </BlurView>

        {/* Active Routing Rules */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>ACTIVE ROUTING</Text>
            <View style={styles.ruleCount}>
              <Text style={styles.ruleCountText}>{rules.filter((r) => r.active).length} Active</Text>
            </View>
          </View>

          <View style={styles.rulesList}>
            {rules.map((rule) => (
              <TouchableOpacity
                key={rule.id}
                style={[
                  styles.ruleItem,
                  !rule.active && styles.ruleItemInactive,
                ]}
                onPress={() => toggleRule(rule.id)}
              >
                <View style={styles.ruleMain}>
                  <View
                    style={[
                      styles.ruleIndicator,
                      { backgroundColor: rule.active ? rule.color : Colors.textMuted },
                    ]}
                  />
                  <View style={styles.ruleContent}>
                    <Text style={[styles.ruleName, !rule.active && styles.ruleTextInactive]}>
                      {rule.name}
                    </Text>
                    <Text style={[styles.ruleCondition, !rule.active && styles.ruleTextInactive]}>
                      {rule.condition}
                    </Text>
                  </View>
                </View>
                <View style={styles.ruleActions}>
                  <View
                    style={[
                      styles.ruleToggle,
                      rule.active ? styles.ruleToggleActive : styles.ruleToggleInactive,
                    ]}
                  >
                    <Animated.View
                      style={[
                        styles.ruleToggleKnob,
                        {
                          transform: [
                            { translateX: rule.active ? 18 : 2 },
                          ],
                          backgroundColor: rule.active ? Colors.background : Colors.textMuted,
                        },
                      ]}
                    />
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </BlurView>

        {/* Node-Based Logic Flow */}
        <BlurView intensity={20} tint="dark" style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>ROUTING FLOW</Text>
            <Ionicons name="analytics" size={20} color={Colors.primary} />
          </View>

          <Text style={styles.helperText}>
            Tap nodes to see routing details
          </Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.nodesContainer}>
            <View style={styles.nodesGrid}>
              {/* Row 1: Source */}
              <View style={styles.nodeRow}>
                {ROUTING_NODES.filter((n) => n.type === 'source').map(renderNode)}
              </View>

              {/* Connection lines */}
              <View style={styles.connectionLine}>
                <Animated.View
                  style={[
                    styles.flowParticle,
                    {
                      transform: [
                        {
                          translateY: flowAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 60],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>

              {/* Row 2: Filters */}
              <View style={styles.nodeRow}>
                {ROUTING_NODES.filter((n) => n.type === 'filter').map(renderNode)}
              </View>

              {/* Connection lines */}
              <View style={styles.connectionLine}>
                <Animated.View
                  style={[
                    styles.flowParticle,
                    {
                      transform: [
                        {
                          translateY: flowAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 60],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>

              {/* Row 3: Actions */}
              <View style={styles.nodeRow}>
                {ROUTING_NODES.filter((n) => n.type === 'action').map(renderNode)}
              </View>

              {/* Connection lines */}
              <View style={styles.connectionLine}>
                <Animated.View
                  style={[
                    styles.flowParticle,
                    {
                      transform: [
                        {
                          translateY: flowAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, 60],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>

              {/* Row 4: Destinations */}
              <View style={styles.nodeRow}>
                {ROUTING_NODES.filter((n) => n.type === 'destination').map(renderNode)}
              </View>
            </View>
          </ScrollView>

          {selectedNode && (
            <BlurView intensity={10} tint="dark" style={styles.nodeDetails}>
              <Text style={styles.nodeDetailsTitle}>Node Details</Text>
              <Text style={styles.nodeDetailsText}>
                {ROUTING_NODES.find((n) => n.id === selectedNode)?.label}
              </Text>
              <Text style={styles.nodeDetailsType}>
                Type: {ROUTING_NODES.find((n) => n.id === selectedNode)?.type}
              </Text>
            </BlurView>
          )}
        </BlurView>

        {/* Contextual Overrides */}
        {showOverrides && (
          <BlurView intensity={20} tint="dark" style={styles.glassCard}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleRow}>
                <Ionicons name="shield-checkmark" size={16} color={Colors.securityGreen} />
                <Text style={styles.cardTitle}>CONTEXTUAL OVERRIDES</Text>
              </View>
            </View>

            <TouchableOpacity style={styles.overrideItem}>
              <View style={styles.overrideIcon}>
                <Ionicons name="call" size={20} color={Colors.error} />
              </View>
              <View style={styles.overrideContent}>
                <Text style={styles.overrideName}>Emergency Bypass</Text>
                <Text style={styles.overrideDesc}>Allow calls marked urgent</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.overrideItem}>
              <View style={styles.overrideIcon}>
                <Ionicons name="people" size={20} color={Colors.securityGreen} />
              </View>
              <View style={styles.overrideContent}>
                <Text style={styles.overrideName}>Family Always</Text>
                <Text style={styles.overrideDesc}>Never filter family contacts</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.overrideItem}>
              <View style={styles.overrideIcon}>
                <Ionicons name="business" size={20} color={Colors.businessGreen} />
              </View>
              <View style={styles.overrideContent}>
                <Text style={styles.overrideName}>Meeting Mode</Text>
                <Text style={styles.overrideDesc}>Auto-silence during calendar events</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
            </TouchableOpacity>
          </BlurView>
        )}

        <View style={{ height: Spacing.xxl }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...Typography.h2,
    color: Colors.text,
  },
  overrideButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  glassCard: {
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.glassBg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    padding: Spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cardTitle: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  helperText: {
    ...Typography.bodySmall,
    color: Colors.textMuted,
    marginBottom: Spacing.md,
    lineHeight: 20,
  },
  inputContainer: {
    gap: Spacing.md,
  },
  ruleInput: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    ...Typography.body,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  generateButtonDisabled: {
    backgroundColor: Colors.surfaceLight,
    opacity: 0.5,
  },
  generateButtonText: {
    ...Typography.body,
    color: Colors.background,
    fontWeight: '600',
  },
  ruleCount: {
    backgroundColor: Colors.primary + '20',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
  },
  ruleCountText: {
    ...Typography.caption,
    color: Colors.primary,
    fontWeight: '600',
  },
  rulesList: {
    gap: Spacing.sm,
  },
  ruleItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  ruleItemInactive: {
    opacity: 0.5,
  },
  ruleMain: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: Spacing.md,
  },
  ruleIndicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
  },
  ruleContent: {
    flex: 1,
    gap: 4,
  },
  ruleName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  ruleCondition: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
  ruleTextInactive: {
    color: Colors.textMuted,
  },
  ruleActions: {
    marginLeft: Spacing.md,
  },
  ruleToggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    padding: 2,
  },
  ruleToggleActive: {
    backgroundColor: Colors.securityGreen,
  },
  ruleToggleInactive: {
    backgroundColor: Colors.surfaceLight,
  },
  ruleToggleKnob: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  nodesContainer: {
    marginVertical: Spacing.md,
  },
  nodesGrid: {
    gap: Spacing.md,
  },
  nodeRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  node: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.md,
    minWidth: 120,
    alignItems: 'center',
    gap: Spacing.xs,
    position: 'relative',
  },
  nodeGlow: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: BorderRadius.md,
  },
  nodeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nodeLabel: {
    ...Typography.bodySmall,
    color: Colors.text,
    fontWeight: '600',
    textAlign: 'center',
  },
  nodeType: {
    ...Typography.caption,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    fontSize: 9,
  },
  connectionLine: {
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  flowParticle: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  nodeDetails: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface + '80',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  nodeDetailsTitle: {
    ...Typography.bodySmall,
    color: Colors.primary,
    fontWeight: '600',
    marginBottom: Spacing.xs,
  },
  nodeDetailsText: {
    ...Typography.body,
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  nodeDetailsType: {
    ...Typography.caption,
    color: Colors.textMuted,
  },
  overrideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  overrideIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: Spacing.md,
  },
  overrideContent: {
    flex: 1,
    gap: 2,
  },
  overrideName: {
    ...Typography.body,
    color: Colors.text,
    fontWeight: '600',
  },
  overrideDesc: {
    ...Typography.bodySmall,
    color: Colors.textSecondary,
  },
});
