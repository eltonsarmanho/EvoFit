/** "Atualizar" for the screen reader, which cannot pull the screen down (WCAG 2.5.7). Goes on the screen title. */
export const refreshAction = (onRefresh: () => void) => ({
  accessibilityActions: [{ name: 'refresh', label: 'Atualizar' }],
  onAccessibilityAction: onRefresh,
});
