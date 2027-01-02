"use client";
// Car of the Day: a gold card beside the daily pack, a slim row on phones, and a dialog with the car's story.
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { X } from "lucide-react";
import { Dialog } from "@/app/components/ui/Dialog";
import { DAILY_DISCOVERY_BONUS } from "@/app/lib/constants";
import { cn } from "@/app/lib/utils";
import styles from "./Home/CarOfTheDay.module.css";

interface TriviaData {
  productionYears: string;
  engine: string | null;
  layout: string | null;
  regionalNames: string | null;
  funFacts: string[];
}

export interface CarOfTheDayData {
  date: string;
  vehicle: { id: string; make: string; model: string; displayModel: string | null };
  image: { id: string; filename: string; url: string };
  trivia: TriviaData | null;
}

interface Props {
  data: CarOfTheDayData;
  isFound: boolean;
}

export function CarOfTheDayCard({ data, isFound }: Props) {
  const titleId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const { trivia, vehicle } = data;
  const model = vehicle.displayModel ?? vehicle.model;
  const facts = [
    ["Years", trivia?.productionYears],
    ["Engine", trivia?.engine],
    ["Layout", trivia?.layout],
    ["Also sold as", trivia?.regionalNames],
  ].filter(([, value]) => value);

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} className={styles.offer}>
        <span className={styles.words}>
          <b>Car of the day</b> <span>{vehicle.make} {model}</span>
        </span>
        <GoldCard data={data} model={model} className={styles.small} />
        <Bonus isFound={isFound} />
      </button>

      {isOpen && createPortal(
        <Dialog
          labelledBy={titleId}
          onEscape={() => setIsOpen(false)}
          overlayClassName="z-[80] items-start overflow-y-auto bg-black/90 p-4 sm:items-center"
          className={styles.details}
        >
          <GoldCard data={data} model={model} className={styles.large} />
          <div className={styles.story}>
            <p className={styles.kicker}>Car of the day</p>
            <h2 id={titleId}>{vehicle.make} {model}</h2>
            {facts.length > 0 && (
              <dl>
                {facts.map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            )}
            {trivia && trivia.funFacts.length > 0 && (
              <ul>{trivia.funFacts.map((fact) => <li key={fact}>{fact}</li>)}</ul>
            )}
            <div className={styles.reward}>
              <Bonus isFound={isFound} />
              <p>
                {isFound
                  ? `You found it today and earned ${DAILY_DISCOVERY_BONUS.toLocaleString("en-CA")} points.`
                  : "Name this car in any game today to earn the bonus."}
              </p>
            </div>
            <Link href="/car-of-the-day/archive">See past cars of the day</Link>
          </div>
          <button type="button" aria-label="Close" onClick={() => setIsOpen(false)} className={styles.close}><X /></button>
        </Dialog>,
        document.body,
      )}
    </>
  );
}

function Bonus({ isFound }: { isFound: boolean }) {
  return (
    <span className={cn(styles.bonus, isFound && styles.found)}>
      {isFound ? "Found" : `+${DAILY_DISCOVERY_BONUS.toLocaleString("en-CA")}`}
    </span>
  );
}

/** Names on the card repeat the text beside it, so screen readers skip it. */
function GoldCard({ data, model, className }: { data: CarOfTheDayData; model: string; className: string }) {
  return (
    <span aria-hidden="true" className={cn(styles.card, className)}>
      <b>{data.vehicle.make}</b>
      <span className={styles.photo}><Image src={data.image.url} alt="" fill sizes="340px" /></span>
      <b>{model}</b>
      {data.trivia && <small>{data.trivia.productionYears}</small>}
    </span>
  );
}
