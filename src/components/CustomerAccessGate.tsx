import { Link } from "@tanstack/react-router";
import { LockKeyhole, Sparkles } from "lucide-react";

type CustomerAccessGateProps = {
  title: string;
  description: string;
  returnTo: "/checkout" | "/custom";
  backTo: "/cart" | "/shop";
  backLabel: string;
};

export function CustomerAccessGate({
  title,
  description,
  returnTo,
  backTo,
  backLabel,
}: CustomerAccessGateProps) {
  const returnState = { from: { pathname: returnTo } };

  return (
    <section className="grid min-h-[65vh] place-items-center bg-[#FFF8F0] px-4 py-12 text-[#2B2118]">
      <div className="w-full max-w-2xl rounded-[28px] border border-[#E8D7B5] bg-white px-6 py-10 text-center shadow-[0_24px_70px_rgba(92,67,35,.12)] sm:px-12 sm:py-14">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-[#D8B875] bg-[#FFF4D6] text-[#80601F]">
          <LockKeyhole size={26} aria-hidden="true" />
        </span>
        <p className="mt-7 text-[10px] font-bold tracking-[0.3em] text-[#C9A86A]">
          A MORE PERSONAL SWEETSERENITY EXPERIENCE
        </p>
        <h1 className="mt-3 font-serif text-3xl sm:text-4xl">{title}</h1>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-[#756858]">{description}</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <Link
            to="/login"
            state={returnState}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#2B2118] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#443527]"
          >
            Sign in to continue
          </Link>
          <Link
            to="/signup"
            state={returnState}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#D8B875] to-[#C9A86A] px-6 py-3 text-sm font-bold text-[#2B2118] shadow-[0_10px_25px_rgba(201,168,106,.25)] transition hover:brightness-105"
          >
            <Sparkles size={16} aria-hidden="true" />
            Create a free account
          </Link>
        </div>
        <p className="mt-5 text-xs leading-5 text-[#756858]">
          After signing in, you’ll return here to continue your order.
        </p>
        <Link
          to={backTo}
          className="mt-7 inline-flex text-sm font-semibold text-[#80601F] underline decoration-[#C9A86A] underline-offset-4"
        >
          {backLabel}
        </Link>
      </div>
    </section>
  );
}
