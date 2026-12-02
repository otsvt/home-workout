<script setup lang="ts">
import { onBeforeUnmount, ref, watch, nextTick } from 'vue'
import { Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler } from 'chart.js'
import { locale, localeCode, t } from '../i18n'
Chart.register(LineController,LineElement,PointElement,LinearScale,CategoryScale,Tooltip,Filler)
Chart.defaults.font.size=18
const props=withDefaults(defineProps<{labels:string[];values:number[];label:string;beginAtZero?:boolean;height?:number}>(),{beginAtZero:true,height:270})
const canvas=ref<HTMLCanvasElement>();let chart:Chart|undefined
watch(()=>[props.labels,props.values,props.label,props.beginAtZero,locale.value],async()=>{
  await nextTick()
  if(!canvas.value)return
  chart?.destroy()
  const style=getComputedStyle(document.documentElement)
  const muted=style.getPropertyValue('--muted').trim()||'#959d9f'
  const accent=style.getPropertyValue('--accent').trim()||'#91c9a1'
  const low=Math.min(...props.values),high=Math.max(...props.values),padding=Math.max((high-low)*.2,.5)
  chart=new Chart(canvas.value,{
    type:'line',
    data:{labels:props.labels,datasets:[{
      label:t(props.label),data:props.values,borderColor:accent,borderWidth:2.5,
      backgroundColor:context=>{
        const {ctx,chartArea}=context.chart
        if(!chartArea)return 'transparent'
        const gradient=ctx.createLinearGradient(0,chartArea.top,0,chartArea.bottom)
        gradient.addColorStop(0,'rgba(145,201,161,.22)');gradient.addColorStop(1,'rgba(145,201,161,0)')
        return gradient
      },pointRadius:props.values.length>20?0:3,pointHoverRadius:6,pointHitRadius:20,
      pointBackgroundColor:accent,pointBorderColor:style.getPropertyValue('--panel').trim()||style.getPropertyValue('--input').trim(),pointBorderWidth:2,fill:true,tension:.35,cubicInterpolationMode:'monotone'
    }]},
    options:{
      responsive:true,maintainAspectRatio:false,locale:localeCode(),
      interaction:{mode:'index',intersect:false},
      plugins:{legend:{display:false},tooltip:{displayColors:false,padding:12,cornerRadius:8}},
      layout:{padding:{top:12,right:8}},
      scales:{
        x:{border:{display:false},ticks:{color:muted,maxRotation:0,autoSkip:true,maxTicksLimit:6,padding:10},grid:{display:false}},
        y:{beginAtZero:props.beginAtZero,...(!props.beginAtZero&&props.values.length?{suggestedMin:Math.max(0,low-padding),suggestedMax:high+padding}:{}),border:{display:false},ticks:{color:muted,maxTicksLimit:5,padding:10},grid:{color:'rgba(140,150,155,.1)',drawTicks:false}}
      }
    }
  })
},{immediate:true,deep:true})
onBeforeUnmount(()=>chart?.destroy())
</script>
<template><div class="chart" :style="{height:`${height}px`}"><canvas ref="canvas" role="img" :aria-label="$t(label)"><p v-for="(value,i) in values" :key="i">{{ $t(labels[i]) }}: {{ $t(value) }}</p></canvas></div></template>
