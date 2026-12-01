<script setup lang="ts">
import { computed } from 'vue'
import { bmiLabels, type BmiCategory } from '../domain/bodyMetrics'
import { decimal } from '../shared/format'
import { t } from '../i18n'

const props=defineProps<{bmi:number;displayBmi:number;category:BmiCategory|null}>()
const minimum=15,maximum=45,radius=130,cx=180,cy=166
const bands:{from:number;to:number;category:BmiCategory;color:string}[]=[
  {from:15,to:18.5,category:'underweight',color:'#78aeca'},
  {from:18.5,to:25,category:'normal',color:'#91c9a1'},
  {from:25,to:30,category:'overweight',color:'#d6bf83'},
  {from:30,to:35,category:'obesity1',color:'#d49e7d'},
  {from:35,to:40,category:'obesity2',color:'#c98c8d'},
  {from:40,to:45,category:'obesity3',color:'#ad7e97'},
]
const fraction=(value:number)=>(value-minimum)/(maximum-minimum)
function point(value:number,r=radius){
  const angle=Math.PI*fraction(value)
  return {x:cx-r*Math.cos(angle),y:cy-r*Math.sin(angle)}
}
function arc(from:number,to:number){const a=point(from),b=point(to);return `M ${a.x} ${a.y} A ${radius} ${radius} 0 0 1 ${b.x} ${b.y}`}
const marker=computed(()=>point(Math.max(minimum,Math.min(maximum,props.bmi))))
const color=computed(()=>bands.find(band=>band.category===props.category)?.color??'var(--muted)')
const categoryText=computed(()=>t(props.category?bmiLabels[props.category]:'Без взрослой оценки нормы'))
const accessibleLabel=computed(()=>`${t('Индекс массы тела')}: ${decimal(props.displayBmi)}. ${categoryText.value}`)
</script>
<template>
  <figure class="bmi-gauge" :style="{'--bmi-color':color}" role="img" :aria-label="accessibleLabel">
    <div class="gauge-visual">
    <svg viewBox="0 0 360 192" aria-hidden="true" class="bmi-dial">
      <path :d="arc(15,45)" class="gauge-track"/>
      <template v-if="category">
        <path v-for="band in bands" :key="band.category" :d="arc(band.from+.65,band.to-.65)" :stroke="band.color" class="gauge-band" :class="{'gauge-band-active':band.category===category}"/>
        <text v-for="tick in [15,18.5,25,30,35,40,45]" :key="tick" :x="point(tick,155).x" :y="point(tick,155).y+4" class="gauge-tick">{{ decimal(tick) }}</text>
        <circle :cx="marker.x" :cy="marker.y" r="10" class="gauge-marker-halo"/>
        <circle :cx="marker.x" :cy="marker.y" r="5" class="gauge-marker"/>
      </template>
    </svg>
    <div class="gauge-reading" aria-hidden="true"><span>{{ $t('Индекс массы тела') }}</span><strong>{{ decimal(displayBmi) }}</strong></div>
    </div>
    <figcaption aria-hidden="true"><span class="gauge-category">{{ categoryText }}</span><span v-if="category&&(bmi<minimum||bmi>maximum)" class="gauge-outside">{{ $t(bmi<minimum?'Значение ниже шкалы':'Значение выше шкалы') }}</span></figcaption>
  </figure>
</template>
<style scoped>
.bmi-gauge{--bmi-color:var(--accent);container-type:inline-size;position:relative;margin:0;width:100%;max-width:360px;justify-self:center;align-self:center}.gauge-visual{position:relative}
.bmi-dial{display:block;width:100%;overflow:visible}.gauge-track{stroke:var(--border);stroke-width:14;fill:none;stroke-linecap:round}.gauge-band{fill:none;stroke-width:14;stroke-linecap:round;opacity:.5}.gauge-band-active{opacity:1}.gauge-tick{font-size:14px;fill:var(--muted);text-anchor:middle;font-variant-numeric:tabular-nums}.gauge-marker-halo{fill:var(--text);stroke:var(--input);stroke-width:3}.gauge-marker{fill:var(--input)}
.gauge-reading{position:absolute;top:46%;left:12%;width:76%;display:flex;align-items:center;flex-direction:column;gap:4px}.gauge-reading>span{font-size:.8125rem;color:var(--muted)}.gauge-reading strong{font-size:clamp(2.2rem,18cqi,4rem);font-weight:600;letter-spacing:-.055em;line-height:1.05;font-variant-numeric:tabular-nums}
figcaption{text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:4px}.gauge-category{color:var(--text);font-size:.875rem;font-weight:500;line-height:1.5;max-width:100%}.gauge-category::before{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--bmi-color);margin-right:8px}.gauge-outside{font-size:.8125rem;color:var(--muted)}
</style>
