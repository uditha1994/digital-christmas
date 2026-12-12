import { AnimatePresence, motion } from 'motion/react'
import { AuroraBackdrop } from './components/AuroraBackdrop.tsx'
import { ArrowLeftIcon } from './components/Icons.tsx'
import { useWishComposer, type Step } from './useWishComposer.ts'
import { useWishLanded } from './useWishLanded.ts'
import { WelcomeStep } from './steps/WelcomeStep.tsx'
import { SelfieStep } from './steps/SelfieStep.tsx'
import { WishStep } from './steps/WishStep.tsx'
import { SendingStep } from './steps/SendingStep.tsx'
import { SuccessStep } from './steps/SuccessStep.tsx'

const FLOW: Step[] = ['selfie', 'wish']
const BACK: Partial<Record<Step, Step>> = { selfie: 'welcome', wish: 'selfie' }

export default function ControlPage() {
  const { state, dispatch, pickFile, submit } = useWishComposer()
  const landed = useWishLanded(state.wish?.id ?? null)
  const { step, selfie } = state
  const back = BACK[step]
  const flowIndex = FLOW.indexOf(step)

  return (
    <div className="relative flex min-h-[100dvh] flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <AuroraBackdrop lights={step === 'welcome' || step === 'success'} />

      {/* header: back + progress dots */}
      <div className="mx-auto flex h-14 w-full max-w-md items-center justify-between px-4">
        <div className="w-11">
          {back && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'go', step: back })}
              className="grid h-11 w-11 place-items-center rounded-full text-mist transition hover:bg-white/5 hover:text-snow"
              aria-label="Back"
            >
              <ArrowLeftIcon />
            </button>
          )}
        </div>
        {flowIndex >= 0 && (
          <div className="flex gap-2" aria-label={`Step ${flowIndex + 1} of ${FLOW.length}`}>
            {FLOW.map((s, i) => (
              <span
                key={s}
                className={`h-1.5 rounded-full transition-all duration-500 ${i <= flowIndex ? 'w-8 bg-gold' : 'w-4 bg-white/15'}`}
              />
            ))}
          </div>
        )}
        <div className="w-11" />
      </div>

      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col">
        <AnimatePresence mode="wait" initial={false}>
          <motion.section
            key={step}
            initial={{ opacity: 0, x: 24, filter: 'blur(6px)' }}
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, x: -24, filter: 'blur(6px)' }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-1 flex-col"
          >
            {step === 'welcome' && <WelcomeStep onStart={() => dispatch({ type: 'go', step: 'selfie' })} />}
            {step === 'selfie' && (
              <SelfieStep
                selfie={selfie}
                processing={state.processing}
                error={state.error}
                onFile={pickFile}
                onRemove={() => dispatch({ type: 'selfie', selfie: null })}
                onNext={() => dispatch({ type: 'go', step: 'wish' })}
              />
            )}
            {step === 'wish' && selfie && (
              <WishStep
                selfie={selfie}
                message={state.message}
                name={state.name}
                decoration={state.decoration}
                error={state.error}
                onMessage={(v) => dispatch({ type: 'message', value: v })}
                onName={(v) => dispatch({ type: 'name', value: v })}
                onDecoration={(v) => dispatch({ type: 'decoration', value: v })}
                onSubmit={submit}
              />
            )}
            {step === 'sending' && selfie && <SendingStep previewUrl={selfie.previewUrl} progress={state.progress} />}
            {step === 'success' && selfie && state.wish && (
              <SuccessStep
                wish={state.wish}
                clientId={state.clientId}
                previewUrl={selfie.previewUrl}
                landed={landed}
                onAnother={() => dispatch({ type: 'reset' })}
              />
            )}
          </motion.section>
        </AnimatePresence>
      </main>
    </div>
  )
}
