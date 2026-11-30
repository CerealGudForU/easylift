// The ⋯ menu on one of your own workouts (feed and profile posts, the full post, the
// workout screen): Edit workout, or Delete workout after a confirmation.
import { router } from 'expo-router';
import { useState } from 'react';

import { ActionSheet } from '@/components/ui/action-sheet';
import { deleteWorkout } from '@/lib/data/actions';
import { haptic } from '@/lib/haptics';
import { afterOwnWorkoutChange } from '@/lib/social';

type Props = {
  workoutId: string;
  title: string;
  visible: boolean;
  onClose: () => void;
  /** Runs after deleting, e.g. to leave a screen that showed the workout. */
  onDeleted?: () => void;
};

export function OwnWorkoutMenu({ workoutId, title, visible, onClose, onDeleted }: Props) {
  const [confirm, setConfirm] = useState(false);
  // One sheet that swaps from the menu to the confirmation, as two modals opening and
  // closing at once can misbehave on Android.
  const close = () => {
    setConfirm(false);
    onClose();
  };
  return confirm ? (
    <ActionSheet
      visible
      title="Delete workout?"
      message="It will be removed from your history, stats and your friends’ feeds. This can’t be undone."
      actions={[
        {
          label: 'Delete workout',
          icon: 'trash-can-outline',
          destructive: true,
          onPress: () => {
            haptic.select();
            deleteWorkout(workoutId);
            afterOwnWorkoutChange(workoutId, true);
            onDeleted?.();
          },
        },
      ]}
      onClose={close}
    />
  ) : (
    <ActionSheet
      visible={visible}
      title={title}
      actions={[
        {
          label: 'Edit workout',
          icon: 'pencil-outline',
          onPress: () => router.push({ pathname: '/workout/edit/[id]', params: { id: workoutId } }),
        },
        // onClose runs first (closing the menu); then this keeps the sheet up as the confirmation.
        { label: 'Delete workout', icon: 'trash-can-outline', destructive: true, onPress: () => setConfirm(true) },
      ]}
      onClose={onClose}
    />
  );
}
