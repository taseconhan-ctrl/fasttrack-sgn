"use client";
import { Button } from "./button";
export function Theme() {
  return <Button variant="outline" aria-label="Đổi chế độ sáng tối" onClick={() => {
    const light = document.documentElement.dataset.theme === "light"
      || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: light)").matches);
    const theme = light ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("review-theme", theme);
  }}>◐</Button>;
}
