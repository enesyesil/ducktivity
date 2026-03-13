import { useEffect, useState } from 'react';
import type { AppSectionId } from '@shared/app';
import type { MyDuckRecommendationUpgradeContract } from '@shared/contracts/myduck';
import { SectionRecommendationCard } from './SectionRecommendationCard';

type MyDuckRecommendationCardProps = {
  section: AppSectionId;
  eyebrow: string;
  localRecommendation: {
    title: string;
    body: string;
    actionTitle: string | null;
  };
  onAction?: (() => void) | undefined;
  className?: string;
};

export function MyDuckRecommendationCard({
  section,
  eyebrow,
  localRecommendation,
  onAction,
  className
}: MyDuckRecommendationCardProps) {
  const [upgrade, setUpgrade] = useState<MyDuckRecommendationUpgradeContract | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadUpgrade(): Promise<void> {
      try {
        const context = await window.ducktivity.myduck.getContextSummary(section);
        const nextUpgrade = await window.ducktivity.myduck.upgradeRecommendation({
          section,
          localTitle: localRecommendation.title,
          localBody: localRecommendation.body,
          actionTitle: localRecommendation.actionTitle,
          contextSummary: context.summary
        });

        if (!cancelled) {
          setUpgrade(nextUpgrade);
        }
      } catch {
        if (!cancelled) {
          setUpgrade(null);
        }
      }
    }

    void loadUpgrade();

    return () => {
      cancelled = true;
    };
  }, [
    section,
    localRecommendation.actionTitle,
    localRecommendation.body,
    localRecommendation.title
  ]);

  return (
    <SectionRecommendationCard
      eyebrow={upgrade ? 'MyDuck:' : eyebrow}
      title={upgrade?.title ?? localRecommendation.title}
      body={upgrade?.body ?? localRecommendation.body}
      actionTitle={localRecommendation.actionTitle}
      {...(onAction ? { onAction } : {})}
      {...(className ? { className } : {})}
    />
  );
}
