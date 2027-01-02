import { LineIcon } from "./LineIcon";
import { useLanguage } from "../context/LanguageContext";
import { bookingLocales, bookingTimezone, monthGrid } from "../lib/bookingCalendar";
import { mailto } from "../lib/contact";

export type BookingAvailability = { state: "loading" | "success" | "error"; times: string[] };

type Props = {
  month: string; currentMonth: string; lastMonth: string;
  availability: BookingAvailability; groups: Map<string, string[]>;
  day?: string; times: string[]; selectedTime?: string;
  hour12: boolean; changeMonth: (offset: number) => void;
  selectDay: (day: string) => void; selectTime: (time: string) => void;
  changeClock: (clock: "12" | "24") => void; retry: () => void;
};

export function BookingCalendarPicker({month,currentMonth,lastMonth,availability,groups,day,times,selectedTime,hour12,changeMonth,selectDay,selectTime,changeClock,retry}:Props) {
  const { t, language } = useLanguage();
  const copy = (key:string) => t(`booking.native.${key}`);
  const locale=bookingLocales[language];
  const formatDay = (date:string) => new Intl.DateTimeFormat(locale,{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(`${date}T12:00:00Z`));
  const formatTime = (time:string) => new Intl.DateTimeFormat(locale,{hour:"numeric",minute:"2-digit",hour12,timeZone:bookingTimezone}).format(new Date(time));
  const monthLabel=new Intl.DateTimeFormat(locale,{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(`${month}-01T12:00:00Z`));
  const weekdays=Array.from({length:7},(_,index)=>new Intl.DateTimeFormat(locale,{weekday:"short",timeZone:"UTC"}).format(new Date(Date.UTC(2026,0,5+index))));
  const emailLink=mailto(t("booking.enquirySubject"),t("booking.enquiryBody"));
  return (
    <div className="pnb-calendar-layout">
      <div className="pnb-calendar">
        <div className="pnb-month">
          <h3 aria-live="polite">{monthLabel}</h3>
          <div className="pnb-month-nav">
            <button type="button" aria-label={copy("previousMonth")} disabled={month<=currentMonth} onClick={()=>changeMonth(-1)}><LineIcon name="NavArrowLeft" size={20} /></button>
            <button type="button" aria-label={copy("nextMonth")} disabled={month>=lastMonth} onClick={()=>changeMonth(1)}><LineIcon name="NavArrowRight" size={20} /></button>
          </div>
        </div>
        <div className="pnb-grid" role="group" aria-label={copy("calendar")} aria-busy={availability.state==="loading"}>
          {weekdays.map((weekday,index)=><span className="pnb-weekday" key={index}>{weekday}</span>)}
          {monthGrid(month).map((date,index)=>date?(<button type="button" key={date} aria-label={formatDay(date)} aria-pressed={date===day} disabled={availability.state!=="success"||!groups.has(date)} onClick={()=>selectDay(date)}>{Number(date.slice(-2))}</button>):<span key={`empty-${index}`}/>)}
        </div>
      </div>
      <div className="pnb-availability">
        <div className="pnb-time-title">
          <h3>{day&&availability.state==="success"?formatDay(day):copy("times")}</h3>
          <div className="pnb-clock" role="group" aria-label={copy("timeFormat")}>
            <button type="button" aria-pressed={hour12} onClick={()=>changeClock("12")}>12h</button>
            <button type="button" aria-pressed={!hour12} onClick={()=>changeClock("24")}>24h</button>
          </div>
        </div>
        <p className="pnb-note">{t("booking.timezone")}</p>
        <p className="pnb-status" role="status">
          {availability.state === "loading" && t("booking.loading")}
          {availability.state === "success" && times.length === 0 && copy("noTimes")}
        </p>
        {availability.state==="error"&&<div className="pnb-status"><p role="alert">{copy("calendarError")}</p><button className="pnb-secondary" type="button" onClick={retry}>{t("booking.retry")}</button><a href={emailLink} className="psl-textlink">{copy("contact")}</a></div>}
        {availability.state==="success"&&times.length>0&&<div className="pnb-times" role="group" aria-label={copy("times")}>{times.map(time=><button key={time} type="button" aria-pressed={selectedTime===time} onClick={()=>selectTime(time)}>{formatTime(time)}</button>)}</div>}
      </div>
    </div>
  );
}
