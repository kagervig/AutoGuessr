// A car's photo, filling the box its parent gives it.
import Image from "next/image";
import { roundImageLoader } from "@/app/lib/round-image";
import styles from "./Battle.module.css";

interface Props {
  url: string | null;
  sizes: string;
  alt?: string;
}

export function CarPhoto({ url, sizes, alt = "" }: Props) {
  return (
    <span className={styles.photo}>
      {url && <Image loader={roundImageLoader} src={url} alt={alt} fill loading="eager" sizes={sizes} draggable={false} />}
    </span>
  );
}
