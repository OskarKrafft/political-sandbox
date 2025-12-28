import { cn } from '@/lib/utils';

interface NewsTickerProps {
  className?: string;
}

const newsItems = [
  "BREAKING: Coalition talks enter third day • CDU demands Finance Ministry",
  "WIRTSCHAFT: Bundesbank warns of inflation risks • Q1 outlook revised",
  "POLITIK: AfD polling at 21% nationally • Eastern states show higher support",
  "INTERNATIONAL: EU summit on migration scheduled for March",
  "MEDIEN: BILD exclusive on cabinet negotiations sparks controversy",
];

export const NewsTicker = ({ className }: NewsTickerProps) => {
  const duplicatedItems = [...newsItems, ...newsItems];

  return (
    <div className={cn("bg-card border-y border-border overflow-hidden py-2", className)}>
      <div className="flex animate-ticker">
        {duplicatedItems.map((item, index) => (
          <div
            key={index}
            className="flex items-center shrink-0 px-8"
          >
            <span className="w-2 h-2 rounded-full bg-primary mr-4" />
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              {item}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
