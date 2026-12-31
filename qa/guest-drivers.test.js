import test from 'node:test'
import assert from 'node:assert/strict'
import { crew, stampParty, partyCount, profile, unlocked, encodeSave, decodeSave } from '../src/career.js'
import { saveChoice } from '../src/save-choice.js'
import { finishChapter } from '../src/story.js'
import { speak, talking } from '../src/story-voice.js'

test('Party stamps are distinct, do not change race results, and survive a cloud round trip', () => {
  const p = profile({ xp: 8000, races: 9, aerial: true, cups: [3, 3, 3] })
  const save = (id = 0) => encodeSave(p, { character: id, color: id }, [null, null, null])
  const race = { ended: true, target: { done: 30 }, directors: [], me: 0, id: 7 }
  const initial = save()
  assert(!unlocked(p, crew[10]) && !unlocked(p, crew[11]))
  for (const patch of [{ ended:false }, {target:{done:0}}, {target:{done:31,dnf:true}}, { directors: [0] }, { id:0 }, {id:10}])
    assert(!stampParty(p, {...race, ...patch}))
  assert(!stampParty({...p,testDrive:true},race))
  assert(stampParty(p,race))
  assert(!stampParty(p,race))
  assert(stampParty(p,{...race,id:8}))
  assert(!unlocked(p,crew[11]))
  assert(stampParty(p,{...race,id:9}))
  assert.equal(partyCount(p),3)
  assert.equal(p.races,9)
  assert.equal(p.xp,8000)
  assert(unlocked(p,crew[11]))
  const earned = save(11)
  assert.equal(saveChoice(initial,earned),'account')
  assert.equal(saveChoice(earned,initial),'device')
  assert.equal(partyCount(decodeSave(earned).career),3)
  assert.equal(decodeSave(earned).character,11)
  for(let i=0;i<5;i++) {
    assert(!unlocked(p,crew[10]))
    finishChapter(i,{done:50,stats:{}},{done:45},p)
  }
  assert(unlocked(p,crew[10]))
  assert.equal(decodeSave(save(10)).character,10)
  assert.equal(saveChoice(earned,save(10)), 'account')
})
test('Dialogue audio follows pause, chapter, line, mute and visibility without stacking', async t=>{
  const events=[]
  const old = [globalThis.document, globalThis.Audio]
  t.after(()=>{[globalThis.document,globalThis.Audio]=old})
  globalThis.document={hidden:false}
  globalThis.Audio=class {
    pause(){this.paused=true}
    play(){this.paused=false; events.push(this.src);return Promise.resolve()}
    removeAttribute(){this.src=''}
    load(){}
  }
  const settings={voices:true,sound:true}
  const scene={line:0,index:3,ending:true}
  speak(scene,settings)
  speak(scene,settings)
  assert(talking())
  scene.paused=true
  speak(scene,settings)
  assert(!talking())
  scene.paused=false
  document.hidden=true
  speak(scene,settings)
  assert(!talking())
  document.hidden=false
  speak(scene,settings)
  scene.line=1
  speak(scene,settings)
  assert.deepEqual(events,['/story/310.mp3','/story/310.mp3','/story/311.mp3'])
  speak(scene,{...settings,voices:false})
  assert(!talking())
  speak(scene,{...settings,sound:false})
  assert(!talking())
  speak(null,settings)
})
