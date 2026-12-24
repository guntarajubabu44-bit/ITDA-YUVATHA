import { useState } from 'react'
import { Stepper } from './Stepper.jsx'

const steps = [
  { id: 'profile', label: 'Profile' },
  { id: 'documents', label: 'Documents' },
  { id: 'review', label: 'Review' },
  { id: 'submit', label: 'Submit' },
]

function InteractiveStepper() {
  const [current, setCurrent] = useState(2)
  return (
    <Stepper
      currentStep={current}
      label="Application progress"
      onStepChange={setCurrent}
      steps={steps}
    />
  )
}

export default {
  title: 'Navigation/Stepper',
  component: Stepper,
  args: { steps, currentStep: 1, label: 'Application progress' },
  parameters: {
    docs: {
      description: {
        component:
          'Progress through a multi-step form. The current step has `aria-current="step"`; completed steps say “completed” to screen readers and can be revisited; later steps are disabled.',
      },
    },
  },
}

export const FirstStep = { args: { currentStep: 0 } }
export const InProgress = {}
export const GoBack = { render: () => <InteractiveStepper /> }
