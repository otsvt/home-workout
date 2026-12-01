import { localeCode, t } from '../i18n'

let context:AudioContext|undefined
export function unlockAudio(){try{context??=new AudioContext();void context.resume()}catch{/* Audio is optional. */}}
export function signal(sound:boolean,voice:boolean,message='Отдых закончен. Следующий подход.') {
  if(sound)try{unlockAudio();const osc=context!.createOscillator(),gain=context!.createGain();osc.connect(gain);gain.connect(context!.destination);osc.frequency.value=660;gain.gain.setValueAtTime(.12,context!.currentTime);gain.gain.exponentialRampToValueAtTime(.001,context!.currentTime+.35);osc.start();osc.stop(context!.currentTime+.35)}catch{/* Browser policy may block sound. */}
  if(voice&&'speechSynthesis' in window){speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(t(message));utterance.lang=localeCode();speechSynthesis.speak(utterance)}
}
