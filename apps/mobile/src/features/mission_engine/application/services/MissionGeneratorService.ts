import * as Crypto from 'expo-crypto';
import {
  type IMissionGeneratorService,
  type GenerationContext,
} from '../../domain/services/IMissionGeneratorService';
import { type IMissionRepository } from '../../domain/repositories/IMissionRepository';
import { type MissionEntity } from '../../domain/models/MissionEntity';

export class MissionGeneratorService implements IMissionGeneratorService {
  constructor(private readonly missionRepo: IMissionRepository) {}

  async generateDailyMissions(context: GenerationContext): Promise<MissionEntity[]> {
    // Call the server-authoritative RPC to generate the missions securely
    await this.missionRepo.generateDailyMissionsRPC(context.userId, context.experienceLevel);

    // Fetch and return the active missions (which now includes the newly generated ones)
    return await this.missionRepo.getActiveMissions(context.userId);
  }

  async generateReplacementMission(
    context: GenerationContext,
    // eslint-disable-next-line unused-imports/no-unused-vars
    skippedMissionId: string,
  ): Promise<MissionEntity> {
    // Generate a simple recovery mission to replace
    const replacement: MissionEntity = {
      id: Crypto.randomUUID(),
      userId: context.userId,
      category: 'RECOVERY',
      type: 'LIFESTYLE',
      difficulty: 'BEGINNER',
      title: 'Active Recovery',
      description: 'Take time to stretch and recover instead.',
      targetValue: 15,
      targetUnit: 'minutes',
      completionMode: 'BOOLEAN',
      estimatedTimeMinutes: 15,
      xpReward: 20,
      status: 'NOT_STARTED',
      isEditable: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await this.missionRepo.saveMissions([replacement]);
    return replacement;
  }
}
