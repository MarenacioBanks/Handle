import * as Haptics from 'expo-haptics';

/**
 * Tactical Haptic Patterns
 * Synchronized haptic feedback for premium, mechanical feel
 */

export class TacticalHaptics {
  /**
   * Button tap - Light, precise feedback
   */
  static button() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  /**
   * Toggle switch - Medium feedback with slight delay
   */
  static toggle() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  /**
   * Selection - Quick double tap pattern
   */
  static async select() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, 50);
  }

  /**
   * Confirmation - Success pattern
   */
  static success() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  /**
   * Warning - Alert pattern
   */
  static warning() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }

  /**
   * Error - Strong error pattern
   */
  static error() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }

  /**
   * Navigation - Subtle feedback for navigation transitions
   */
  static navigation() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  /**
   * Long press - Heavy impact for long press start
   */
  static longPress() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }

  /**
   * Swipe - Light feedback for swipe gestures
   */
  static swipe() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  /**
   * Modal open - Medium feedback with slight delay
   */
  static async modalOpen() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  /**
   * Modal close - Light feedback
   */
  static modalClose() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  /**
   * Tactical scan - Triple pulse pattern
   */
  static async tacticalScan() {
    for (let i = 0; i < 3; i++) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }

  /**
   * Signal interference - Irregular pattern for errors
   */
  static async signalInterference() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await new Promise(resolve => setTimeout(resolve, 150));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await new Promise(resolve => setTimeout(resolve, 100));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  /**
   * Boot sequence - Progressive feedback pattern
   */
  static async bootSequence() {
    const impacts = [
      Haptics.ImpactFeedbackStyle.Light,
      Haptics.ImpactFeedbackStyle.Medium,
      Haptics.ImpactFeedbackStyle.Heavy,
    ];

    for (const impact of impacts) {
      await Haptics.impactAsync(impact);
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }

  /**
   * AI processing - Subtle pulse pattern
   */
  static async aiProcessing() {
    for (let i = 0; i < 2; i++) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await new Promise(resolve => setTimeout(resolve, 300));
    }
  }

  /**
   * Message sent - Quick double tap
   */
  static async messageSent() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await new Promise(resolve => setTimeout(resolve, 80));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  /**
   * Message received - Single medium impact
   */
  static messageReceived() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }

  /**
   * Call incoming - Repeating pattern
   */
  static async callIncoming() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await new Promise(resolve => setTimeout(resolve, 500));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }

  /**
   * Secure action - Authorization pattern
   */
  static async secureAction() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    await new Promise(resolve => setTimeout(resolve, 100));
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }
}
