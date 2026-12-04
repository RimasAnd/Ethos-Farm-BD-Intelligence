export function verticalLabel(id: string): string {
  return (
    {
      experience: 'Customer & Employee Experience',
      people: 'People Solutions & Managed Services',
      learning: 'Learning & Development',
      innovation: 'Innovation, Data & Insights',
    }[id] ?? id
  );
}
