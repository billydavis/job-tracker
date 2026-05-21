import { Outlet } from 'react-router-dom'

export default function AuthLayout() {
  return (
    <div className="min-h-screen flex">
      {/* Accent panel — desktop only */}
      <div className="hidden lg:flex lg:w-2/5 xl:w-1/2 flex-col justify-between bg-[oklch(0.18_0.01_258)] p-12">
        <div className="flex items-center gap-3">
          <img src="/job-hunter192x192.png" alt="Job Tracker" className="size-10" />
          <span className="text-white text-lg font-semibold tracking-tight">Job Tracker</span>
        </div>
        <div>
          <p className="text-white/90 text-3xl font-semibold leading-snug max-w-xs">
            Track every application. Land the right role.
          </p>
          <p className="mt-3 text-white/60 text-sm">
            Organize your pipeline, follow up on time, and stay on top of every opportunity.
          </p>
        </div>
        <p className="text-white/30 text-xs">© {new Date().getFullYear()} Job Tracker</p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 bg-background">
        <div className="w-full max-w-sm">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
