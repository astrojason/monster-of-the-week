import { splitCommaList } from "@/lib/commaList";
import { clampStat } from "@/lib/stats";

interface HunterFormFields {
  charm: number;
  cool: number;
  sharp: number;
  tough: number;
  weird: number;
  moves: string;
  gear: string;
  options: string;
}

/** The stat block and comma-separated lists of a hunter form, as stored on the hunter. */
export function hunterListFields(form: HunterFormFields) {
  return {
    stats: {
      charm: clampStat(form.charm),
      cool: clampStat(form.cool),
      sharp: clampStat(form.sharp),
      tough: clampStat(form.tough),
      weird: clampStat(form.weird),
    },
    moves: splitCommaList(form.moves),
    gear: splitCommaList(form.gear),
    options: splitCommaList(form.options),
  };
}
