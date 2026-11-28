import { Skeleton } from '@/components/ui/skeleton'

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="mb-6 space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="panel divide-y divide-border">
        <div className="grid grid-cols-2 gap-px bg-border min-[60rem]:grid-cols-4">
          <Skeleton className="h-20 rounded-none bg-paper-2" />
          <Skeleton className="h-20 rounded-none bg-paper-2" />
          <Skeleton className="h-20 rounded-none bg-paper-2" />
          <Skeleton className="h-20 rounded-none bg-paper-2" />
        </div>
        <Skeleton className="h-64 rounded-none" />
        <Skeleton className="h-40 rounded-none" />
      </div>
    </div>
  )
}

export function LoginSkeleton() {
  return (
    <div
      className="flex min-h-svh items-start bg-background px-6 pt-24 min-[60rem]:px-16 min-[60rem]:pt-32"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading</span>
      <div className="w-full max-w-sm">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-2 h-4 w-full" />
        <Skeleton className="mt-8 h-9 w-full" />
      </div>
    </div>
  )
}
