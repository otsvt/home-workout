export const time = (seconds:number) => `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(Math.floor(seconds%60)).padStart(2,'0')}`
export const minutes = (seconds:number) => `${Math.max(0,Math.round(seconds/60))} мин`
export const decimal = (value:number) => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(value)
export const displayWeight = (kg:number,unit:'kg'|'lb') => `${decimal(unit==='lb'?kg*2.2046226218:kg)} ${unit==='lb'?'фунт.':'кг'}`
export const toKg=(value:number,unit:'kg'|'lb')=>unit==='lb'?Math.round(value/2.2046226218*1000)/1000:value
export const fromKg=(value:number,unit:'kg'|'lb')=>unit==='lb'?Math.round(value*2.2046226218*100)/100:value
