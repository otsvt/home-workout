<script setup lang="ts">
import { onBeforeUnmount, ref, watch, nextTick } from 'vue'
import { Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler } from 'chart.js'
import { locale, localeCode, t } from '../i18n'
Chart.register(LineController,LineElement,PointElement,LinearScale,CategoryScale,Tooltip,Filler)
const props=defineProps<{labels:string[];values:number[];label:string}>()
const canvas=ref<HTMLCanvasElement>();let chart:Chart|undefined
watch(()=>[props.labels,props.values,props.label,locale.value],async()=>{
  await nextTick()
  if(!canvas.value)return
  chart?.destroy()
  chart=new Chart(canvas.value,{
    type:'line',
    data:{labels:props.labels,datasets:[{
      label:t(props.label),data:props.values,borderColor:'#91c9a1',
      backgroundColor:'rgba(145,201,161,.08)',pointRadius:4,
      pointBackgroundColor:'#91c9a1',fill:true,tension:.2
    }]},
    options:{
      responsive:true,maintainAspectRatio:false,locale:localeCode(),
      plugins:{legend:{display:false}},
      scales:{
        x:{ticks:{color:'#959d9f'},grid:{display:false}},
        y:{beginAtZero:true,ticks:{color:'#959d9f'},grid:{color:'rgba(140,150,155,.12)'}}
      }
    }
  })
},{immediate:true,deep:true})
onBeforeUnmount(()=>chart?.destroy())
</script>
<template><div class="chart"><canvas ref="canvas" role="img" :aria-label="$t(label)"><p v-for="(value,i) in values" :key="i">{{ $t(labels[i]) }}: {{ $t(value) }}</p></canvas></div></template>
