'use client';
import { ReactLenis } from 'lenis/react';
import { useTransform, motion, useScroll, MotionValue } from 'motion/react';
import { useRef, forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { MessageSquare, ChefHat, Users } from 'lucide-react';

const iconMap: Record<string, React.ReactNode> = {
  'message-square': <MessageSquare className="h-5 w-5 text-primary" />,
  'chef-hat': <ChefHat className="h-5 w-5 text-primary" />,
  'users': <Users className="h-5 w-5 text-primary" />,
};

interface ProjectData {
  title: string;
  description: string;
  link?: string;
  icon?: string;
  color: string;
}

interface CardProps {
  i: number;
  title: string;
  description: string;
  url?: string;
  icon?: string;
  color: string;
  progress: MotionValue;
  range: [number, number];
  targetScale: number;
}

export const Card = ({
  i,
  title,
  description,
  url,
  icon,
  color,
  progress,
  range,
  targetScale,
}: CardProps) => {
  const container = useRef(null);
  const { scrollYProgress } = useScroll({
    target: container,
    offset: ['start end', 'start start'],
  });

  const imageScale = useTransform(scrollYProgress, [0, 1], [2, 1]);
  const scale = useTransform(progress, range, [1, targetScale]);

  const hasImage = !!url;

  return (
    <div
      ref={container}
      className="h-screen flex items-center justify-center sticky top-0"
    >
      <motion.div
        style={{
          scale,
          top: `calc(-5vh + ${i * 25}px)`,
        }}
        className={cn(
          'relative -top-[25%] w-[90%] md:w-[70%] max-w-3xl origin-top',
          'rounded-2xl border border-border/40',
          'bg-card shadow-[0_20px_60px_rgba(0,0,0,0.3)]',
          hasImage ? 'h-[450px] flex flex-col p-6 md:p-12' : 'p-[1px]'
        )}
      >
        {hasImage ? (
          <>
            <h2 className="text-center m-0 text-2xl md:text-3xl font-bold text-foreground">
              {title}
            </h2>
            <div className="flex flex-col md:flex-row h-full mt-6 md:mt-12 gap-6 md:gap-12">
              <div className="w-full md:w-[40%] relative">
                <p className="text-base md:text-lg text-muted-foreground first-letter:text-3xl first-letter:font-bold">
                  {description}
                </p>
              </div>
              <div className="relative w-full md:w-[60%] h-full rounded-2xl overflow-hidden">
                <motion.div className="w-full h-full" style={{ scale: imageScale }}>
                  <img src={url} alt={title} className="object-cover w-full h-full" />
                </motion.div>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-[calc(1rem-1px)] bg-card p-6 md:p-8 flex flex-col gap-4">
            {icon && iconMap[icon] && (
              <div className="w-fit rounded-lg border border-border p-2.5">
                {iconMap[icon]}
              </div>
            )}
            <h2 className="text-lg md:text-xl font-bold text-foreground">
              {title}
            </h2>
            <p className="text-sm md:text-base text-muted-foreground leading-relaxed max-w-xl">
              {description}
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
};

interface StackingCardsProps {
  title?: string;
  subtitle?: string;
  projects: ProjectData[];
}

const StackingCards = forwardRef<HTMLDivElement, StackingCardsProps>(
  ({ title, subtitle, projects }, ref) => {
    const container = useRef(null);
    const { scrollYProgress } = useScroll({
      target: container,
      offset: ['start start', 'end end'],
    });

    return (
      <div ref={ref}>
        {title && (
          <div className="flex flex-col items-center justify-center py-16 md:py-24 gap-4 text-center px-4">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl max-w-3xl">
              {title}
            </h2>
            {subtitle && (
              <p className="text-lg text-muted-foreground max-w-2xl">
                {subtitle}
              </p>
            )}
          </div>
        )}

        <div ref={container}>
          {projects.map((project, i) => {
            const targetScale = 1 - (projects.length - i) * 0.05;
            return (
              <Card
                key={`p_${i}`}
                i={i}
                title={project.title}
                description={project.description}
                url={project.link}
                icon={project.icon}
                color={project.color}
                progress={scrollYProgress}
                range={[i * (1 / projects.length), 1]}
                targetScale={targetScale}
              />
            );
          })}
        </div>
      </div>
    );
  }
);

StackingCards.displayName = 'StackingCards';

export default StackingCards;
