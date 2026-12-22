// Vibración de "éxito": el toque háptico del sistema; si el teléfono no lo tiene, una vibración corta de respaldo.
import * as Haptics from 'expo-haptics';
import { Vibration } from 'react-native';

export function vibrarExito() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => Vibration.vibrate([0, 80, 90, 80]));
}
