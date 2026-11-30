export function getTheme(): "light" | "dark" {
  return (localStorage.getItem("control.theme") as "light" | "dark" | null) ??
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}
export function applyTheme(t: "light" | "dark") {
  localStorage.setItem("control.theme", t);
  document.documentElement.classList.toggle("dark", t === "dark");
}
