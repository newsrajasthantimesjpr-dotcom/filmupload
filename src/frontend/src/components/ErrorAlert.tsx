import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { getErrorMessage } from "../lib/errors";

interface ErrorAlertProps {
  error: unknown;
  fallback: string;
  className?: string;
  ocid?: string;
}

export function ErrorAlert({
  error,
  fallback,
  className,
  ocid,
}: ErrorAlertProps) {
  return (
    <Alert variant="destructive" className={className} data-ocid={ocid}>
      <AlertCircle className="h-4 w-4" />
      <AlertDescription>{getErrorMessage(error, fallback)}</AlertDescription>
    </Alert>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-destructive flex items-center gap-1">
      <AlertCircle className="h-3 w-3" /> {message}
    </p>
  );
}
