import { HeartPulse, Activity, Clock, PersonStanding, Baby, UserRound, Wind, Flower2 } from 'lucide-react'
import { SENSITIVITY_PROFILES, ACTIVITY_PROFILES } from '../engine/decisionEngine.js'
import Card from './Card.jsx'
import RadioGroup from './RadioGroup.jsx'

const ICONS = { general: UserRound, asthma: Wind, heart: HeartPulse, pregnancy: Flower2, elderly: PersonStanding, child: Baby }
const tile = (on) => `chip items-start text-left rounded-2xl p-3 min-h-[60px] text-[13px] leading-snug ${on ? 'chip-on' : ''}`

export default function UserProfileForm({ sensitivity, setSensitivity, activity, setActivity, timeWindow, setTimeWindow, t }) {
  const times = [
    { id: 'now', label: t.timeNow },
    { id: 'morning', label: t.timeMorning },
    { id: 'midday', label: t.timeMidday },
    { id: 'evening', label: t.timeEvening },
    { id: 'night', label: t.timeNight },
  ]
  return (
    <Card icon={Activity} title={t.userProfileSection} headingId="profile-heading">
      <div className="space-y-6">
        <div>
          <p id="sens-label" className="eyebrow mb-2.5">{t.healthSensitivityLabel}</p>
          <RadioGroup
            labelledBy="sens-label"
            options={Object.keys(SENSITIVITY_PROFILES).map((id) => ({ id, label: t.sensitivities[id] }))}
            value={sensitivity}
            onChange={setSensitivity}
            className="grid grid-cols-2 gap-2"
            optionClass={tile}
            render={(o, on) => {
              const Icon = ICONS[o.id]
              return (
                <>
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${on ? 'text-teal-400' : 'text-slate-500'}`} aria-hidden="true" />
                  <span>{o.label}</span>
                </>
              )
            }}
          />
        </div>
        <div>
          <p id="act-label" className="eyebrow mb-2.5">{t.activityLabel}</p>
          <RadioGroup
            labelledBy="act-label"
            options={Object.keys(ACTIVITY_PROFILES).map((id) => ({ id, label: t.activities[id] }))}
            value={activity}
            onChange={setActivity}
            className="grid grid-cols-2 gap-2"
            optionClass={tile}
          />
        </div>
        <div>
          <p id="time-label" className="eyebrow mb-2.5 flex items-center gap-2">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            {t.timeWindowLabel}
          </p>
          <RadioGroup
            labelledBy="time-label"
            options={times}
            value={timeWindow}
            onChange={setTimeWindow}
            className="flex flex-wrap gap-2"
            optionClass={(on) => `chip rounded-full text-[13px] ${on ? 'chip-on' : ''}`}
          />
        </div>
      </div>
    </Card>
  )
}
