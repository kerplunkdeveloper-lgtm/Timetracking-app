import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { Button, IconButton, T } from '@/components/ui';
import { ExerciseInfo } from '@/components/workout/ExerciseInfo';
import { useTheme } from '@/theme/ThemeProvider';
import { exerciseById } from '@/workout/exercises';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = exerciseById(id ?? '');
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: insets.top + 8, paddingBottom: 6 }}>
        <IconButton name="chevron-back" onPress={() => goBack()} size={40} accessibilityLabel="Back" />
        <T variant="heading">Exercise</T>
        <View style={{ width: 40 }} />
      </View>
      {e ? (
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
          <ExerciseInfo exercise={e} figureSize={260} />
        </ScrollView>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <T variant="heading">Exercise not found</T>
          <Button title="Go back" variant="secondary" onPress={() => goBack()} style={{ marginTop: 16 }} />
        </View>
      )}
    </View>
  );
}
