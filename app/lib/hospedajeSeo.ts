export const HOSPEDAJE_SITE = "https://www.rosariomarket.com.ar";
export const HOSPEDAJE_PATH = "/hospedaje-en-rosario";
export const generalLodgingSeo={title:"Hospedajes en Rosario",description:"Encontrá hoteles, aparts, pensiones, habitaciones y alquileres temporarios en Rosario. Compará alojamientos cerca de tu destino y contactá directamente, sin comisiones.",keywords:["hospedaje en Rosario","hoteles en Rosario","alquiler temporario Rosario","habitaciones en Rosario","pensiones Rosario"]};
export function lodgingSeo(date = new Date(), institution?: string, requestedYear?: number) {
  const parts = new Intl.DateTimeFormat("en", {timeZone:"America/Argentina/Cordoba",year:"numeric",month:"numeric"}).formatToParts(date);
  const year=Number(parts.find(p=>p.type==="year")?.value);
  const month=Number(parts.find(p=>p.type==="month")?.value);
  const targetYear=month>=8?year+1:year;
  const secondaryYear=month>=8?year:year+1;
  const focus=requestedYear ?? targetYear;
  const title=institution?`Pensiones y residencias cerca de ${institution} en Rosario`:`Hospedaje y alquiler para estudiantes en Rosario ${focus}`;
  const description=`Encontrá alojamiento en Rosario para estudiar o trabajar en ${focus}. Compará pensiones, residencias y habitaciones por mes, cerca de facultades y colegios. Contactá directamente, sin comisiones. También opciones para ${focus===targetYear?secondaryYear:targetYear}.`;
  return {targetYear,secondaryYear,title,description,keywords:[`alquiler estudiantes Rosario ${targetYear}`,`alquiler estudiantes Rosario ${secondaryYear}`,"pensiones estudiantiles Rosario","residencias universitarias Rosario","habitaciones por mes Rosario","hospedaje en Rosario",...(institution?[`alquiler cerca de ${institution}`]:[])],studentSlug:`alquiler-estudiantes-rosario-${targetYear}`,secondarySlug:`alquiler-estudiantes-rosario-${secondaryYear}`};
}
export const institutionSlug=(slug:string)=>`pensiones-y-residencias-cerca-de-${slug}`;
export const jsonLd=(data:unknown)=>JSON.stringify(data).replace(/</g,"\\u003c");

