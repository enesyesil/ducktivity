import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent } from './components/ui/card';
import { cn } from './lib/utils';

type SectionRecommendationCardProps = {
  eyebrow: string;
  title: string;
  body: string;
  actionTitle?: string | null;
  onAction?: (() => void) | undefined;
  className?: string;
};

export function SectionRecommendationCard({
  eyebrow,
  title,
  body,
  actionTitle = null,
  onAction,
  className
}: SectionRecommendationCardProps) {
  return (
    <Card
      className={cn(
        'section-recommendation-card gap-4 bg-[linear-gradient(135deg,rgba(245,236,205,0.92),rgba(255,253,250,0.88))]',
        className
      )}
    >
      <Badge
        variant="outline"
        className="w-fit section-label px-3"
      >
        {eyebrow}
      </Badge>
      <CardContent className="gap-3 p-0">
        <h2 className="text-xl font-semibold tracking-[-0.03em] text-foreground">{title}</h2>
        <p className="max-w-[70ch] text-[15px] leading-7 text-muted-foreground">{body}</p>
      </CardContent>
      {actionTitle && onAction ? (
        <Button
          type="button"
          variant="default"
          className="w-fit"
          onClick={onAction}
        >
          {actionTitle}
        </Button>
      ) : null}
    </Card>
  );
}
