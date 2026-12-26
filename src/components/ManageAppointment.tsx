import { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import { rateFor } from "../config/pricing";
import { formatPrice } from "../lib/money";
import { bookingLocales, bookingTimezone, groupBookingSlots, madridDay, shiftMonth } from "../lib/bookingCalendar";
import { getAppointment, getAppointmentSlots, changeAppointment, type AppointmentView } from "../lib/nativeBookingApi";
import { mailto } from "../lib/contact";
import { BookingCalendarPicker, type BookingAvailability } from "./BookingCalendarPicker";
import "./NativeBooking.css";

export function ManageAppointment({token}:{token:string}){
  const {t,language,setLanguage}=useLanguage();
  const copy=(key:string)=>t(`booking.manage.${key}`);
  const [appointment,setAppointment]=useState<AppointmentView>();
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState<string>();
  const [mode,setMode]=useState<"main"|"move"|"cancel">("main");
  const [busy,setBusy]=useState(false);
  const [pending,setPending]=useState<"move"|"cancel">();
  const [notice,setNotice]=useState<string>();
  const previousStart=useRef<string | undefined>(undefined);
  const pollCount=useRef(0);
  const initialLocale=useRef(false);
  const mounted=useRef(true);
  const submitting=useRef(false);
  const currentMonth=madridDay(new Date()).slice(0,7);
  const lastMonth=madridDay(new Date(Date.now()+30*86400000)).slice(0,7);
  const [month,setMonth]=useState(currentMonth);
  const [availability,setAvailability]=useState<BookingAvailability>({state:"loading",times:[]});
  const [reload,setReload]=useState(0);
  const [selectedDay,setSelectedDay]=useState<string>();
  const [selectedTime,setSelectedTime]=useState<string>();
  const [clock,setClock]=useState<"12"|"24">();
  const groups=useMemo(()=>groupBookingSlots(availability.times),[availability.times]);
  const day=selectedDay&&groups.has(selectedDay)?selectedDay:groups.keys().next().value as string|undefined;
  const times=day?groups.get(day)??[]:[];
  const hour12=clock?clock==="12":language==="en";
  const emailLink=mailto(t("booking.enquirySubject"),t("booking.enquiryBody"));
  function when(instant:string){return new Intl.DateTimeFormat(bookingLocales[language],{timeZone:bookingTimezone,dateStyle:"full",timeStyle:"short",hour12}).format(new Date(instant));}

  async function load(){
    setLoading(true);setError(undefined);
    try{
      const data=await getAppointment(token);
      if(!mounted.current)return;
      setAppointment(data);
      if(!initialLocale.current){initialLocale.current=true;if(data.language==="en"||data.language==="es")setLanguage(data.language);}
      if(data.state==="checking")setPending(data.operation||pending);
      else{
        if(pending==="move"&&previousStart.current&&previousStart.current!==data.start)setNotice("moved");
        if(data.state==="cancelled")setNotice("cancelled");
        setPending(undefined);
      }
    }catch{if(mounted.current)setError("unavailable");}
    finally{if(mounted.current)setLoading(false);}
  }
  useEffect(()=>{mounted.current=true;void load();return()=>{mounted.current=false;};},[token]);
  useEffect(()=>{
    if(mode!=="move")return;
    const controller=new AbortController();setAvailability({state:"loading",times:[]});
    getAppointmentSlots(token,month,controller.signal).then(slots=>{if(!controller.signal.aborted)setAvailability({state:"success",times:slots});}).catch(()=>{if(!controller.signal.aborted)setAvailability({state:"error",times:[]});});
    return()=>controller.abort();
  },[mode,token,month,reload]);

  async function submit(action:"move"|"cancel"){
    if(!appointment||submitting.current)return;
    submitting.current=true;pollCount.current=0;setBusy(true);setError(undefined);setNotice(undefined);previousStart.current=appointment.start;
    try{
      const state=await changeAppointment(token,action,appointment.revision,action==="move"?selectedTime:undefined);
      if(state==="checking"){
        setMode("main");setPending(action);
        setAppointment({...appointment,state:"checking",operation:action,canMove:false,canCancel:false});
      }else if(state==="refresh"){
        setMode("main");await load();setError("refresh");
      }else if(state==="slot_unavailable"){
        setError("slotUnavailable");setSelectedTime(undefined);setReload(value=>value+1);
      }else setError(state==="staff"?"staff":"unavailable");
    }catch{
      setMode("main");setPending(action);setAppointment({...appointment,state:"checking",operation:action,canMove:false,canCancel:false});
    }finally{submitting.current=false;setBusy(false);}
  }
  useEffect(()=>{
    if(!pending||busy||loading||appointment?.state!=="checking"||pollCount.current>=5)return;
    const timer=window.setTimeout(()=>{pollCount.current+=1;void load();},4000);
    return()=>window.clearTimeout(timer);
  },[pending,busy,loading,appointment?.state]);

  return <section className="pluma-native-booking" aria-label={copy("title")}>
    <div className="pnb-top"><p className="pnb-step">{copy("privateLink")}</p><div className="pnb-language" role="group" aria-label={t("booking.native.language")}><button type="button" lang="en" aria-pressed={language==="en"} onClick={()=>setLanguage("en")}>EN</button><button type="button" lang="es" aria-pressed={language==="es"} onClick={()=>setLanguage("es")}>ES</button></div></div>
    <h2 className="pnb-heading">{copy(mode==="move"?"moveTitle":mode==="cancel"?"cancelTitle":"title")}</h2>
    {loading&&!appointment&&<p role="status">{copy("loading")}</p>}
    {error&&<p className="pnb-error" role="alert">{copy(error)}</p>}
    {!appointment&&!loading&&<><button type="button" className="pnb-secondary" onClick={()=>void load()}>{t("booking.retry")}</button><a href={emailLink} className="psl-textlink">{t("booking.native.contact")}</a></>}
    {appointment&&<>
      <div className="pnb-summary"><strong>{appointment.duration} {t("booking.native.minutes")} · {formatPrice(rateFor(appointment.duration).cents,language)}</strong><span>{when(appointment.start)}</span><span>{appointment.payment==="bono"?t("booking.native.bonoPayment"):t("booking.payAtStudio")}</span></div>
      {notice&&<p role="status">{copy(notice)}</p>}
      {appointment.state==="cancelled"&&<p>{copy("cancelled")}</p>}
      {appointment.state==="completed"||appointment.state==="no_show"?<p>{copy("past")}</p>:null}
      {appointment.state==="checking"&&<div className="pnb-result"><p role="status">{copy("checking")}</p><button className="pnb-secondary" type="button" disabled={loading} onClick={()=>void load()}>{copy("check")}</button></div>}
      {appointment.state==="scheduled"&&mode==="main"&&<>
        <p className="pnb-note">{t("booking.timezone")}</p>
        <div className="pnb-management-actions">
          {appointment.canMove&&<button type="button" className="psl-button pnb-primary" onClick={()=>{setMode("move");setNotice(undefined);setError(undefined);}}>{copy("move")}</button>}
          {appointment.canCancel&&<button type="button" className="pnb-secondary" onClick={()=>{setMode("cancel");setNotice(undefined);setError(undefined);}}>{copy("cancel")}</button>}
        </div>
        {(!appointment.canMove||!appointment.canCancel)&&<p className="pnb-note">{copy(appointment.lateBono?"lateBono":"staff")} <a href={emailLink} className="psl-textlink">{t("booking.native.contact")}</a></p>}
      </>}
      {appointment.state==="scheduled"&&mode==="move"&&<>
        <BookingCalendarPicker month={month} currentMonth={currentMonth} lastMonth={lastMonth} availability={availability} groups={groups} day={day} times={times} selectedTime={selectedTime} hour12={hour12} changeMonth={offset=>{setMonth(value=>shiftMonth(value,offset));setSelectedDay(undefined);setSelectedTime(undefined);}} selectDay={date=>{setSelectedDay(date);setSelectedTime(undefined);}} selectTime={setSelectedTime} changeClock={setClock} retry={()=>setReload(value=>value+1)}/>
        <div className="pnb-bottom"><button type="button" className="pnb-secondary" disabled={busy} onClick={()=>setMode("main")}>{copy("back")}</button><button type="button" className="psl-button pnb-primary" disabled={busy||!selectedTime||!times.includes(selectedTime)||availability.state!=="success"} onClick={()=>void submit("move")}>{busy?copy("working"):copy("confirmMove")}</button></div>
      </>}
      {appointment.state==="scheduled"&&mode==="cancel"&&<><p>{copy("cancelQuestion")}</p><div className="pnb-bottom"><button type="button" className="pnb-secondary" disabled={busy} onClick={()=>setMode("main")}>{copy("keep")}</button><button type="button" className="psl-button pnb-primary" disabled={busy} onClick={()=>void submit("cancel")}>{busy?copy("working"):copy("confirmCancel")}</button></div></>}
    </>}
  </section>;
}
