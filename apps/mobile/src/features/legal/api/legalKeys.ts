export const legalKeys = {
  all: ['legal'] as const,
  document: (type: string) => [...legalKeys.all, 'document', type] as const,
  acceptances: (userId: string | null) => [...legalKeys.all, 'acceptances', userId] as const,
};
