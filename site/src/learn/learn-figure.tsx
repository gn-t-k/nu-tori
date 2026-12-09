export const LearnFigure = ({
  src,
  alt,
  width,
  height,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
}) => <img class="learn-figure" src={src} alt={alt} width={width} height={height} loading="lazy" />;
