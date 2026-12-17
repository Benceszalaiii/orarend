"use client";

import { hu } from "date-fns/locale/hu";
import { Calendar, type CalendarProps } from "@/components/ui/calendar";

//* A heti rács hétválasztó naptára, magyarul. Csak a `week-calendar-lazy.tsx`
//* tölti be — lásd ott, miért.
export default function WeekCalendar(props: CalendarProps) {
  return <Calendar locale={hu} {...props} />;
}
