"use client";

import { useEffect, useState } from "react";
import { Save, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ShopAnimalRow {
  animal_key: string;
  name_ko: string;
  image_path: string;
  payment_mode: "leaves_only" | "branches_only" | "both";
  price_leaves: number;
  price_branches: number;
  is_active: boolean;
}

export function AdminShopAnimalsPanel() {
  const [animals, setAnimals] = useState<ShopAnimalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/shop-animals")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.animals)) {
          setAnimals(data.animals);
        }
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }, []);

  function updateField(
    key: string,
    patch: Partial<ShopAnimalRow>
  ) {
    setAnimals((prev) =>
      prev.map((a) => (a.animal_key === key ? { ...a, ...patch } : a))
    );
  }

  async function handleSave(row: ShopAnimalRow) {
    setSavingKey(row.animal_key);
    setSavedKey(null);
    try {
      const res = await fetch("/api/admin/shop-animals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(row),
      });
      const data = await res.json();
      if (res.ok && data.animal) {
        updateField(row.animal_key, data.animal);
        setSavedKey(row.animal_key);
        window.setTimeout(() => setSavedKey(null), 1800);
      }
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <section className="sketch-box p-5 space-y-4">
      <div className="flex items-center gap-2">
        <ShoppingBag className="h-4 w-4 text-zinc-900" />
        <h2 className="text-base font-bold text-zinc-900">
          동물 상점 가격 설정
        </h2>
      </div>

      {loading ? (
        <p className="text-xs text-zinc-500 py-3">불러오는 중...</p>
      ) : (
        <div className="space-y-2.5">
          {animals.map((row) => (
            <div
              key={row.animal_key}
              className="sketch-box-soft bg-white p-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-[120px]">
                <img
                  src={row.image_path}
                  alt={row.name_ko}
                  className="h-10 w-10 object-contain"
                />
                <div>
                  <div className="text-xs font-bold text-zinc-900">
                    {row.name_ko}
                  </div>
                  <div className="text-[10px] text-zinc-500">
                    {row.animal_key}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  value={row.payment_mode}
                  onChange={(e) =>
                    updateField(row.animal_key, {
                      payment_mode: e.target.value as ShopAnimalRow["payment_mode"],
                    })
                  }
                  className="h-8 rounded-md border border-zinc-900 bg-white px-2 text-xs"
                >
                  <option value="leaves_only">나뭇잎만</option>
                  <option value="branches_only">나뭇가지(과금)만</option>
                  <option value="both">나뭇잎·나뭇가지 모두 허용</option>
                </select>

                <label className="flex items-center gap-1">
                  <span className="text-[11px] text-zinc-600">나뭇잎</span>
                  <Input
                    type="number"
                    min={0}
                    disabled={row.payment_mode === "branches_only"}
                    value={row.payment_mode === "branches_only" ? 0 : row.price_leaves}
                    onChange={(e) =>
                      updateField(row.animal_key, {
                        price_leaves: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="h-8 w-20 border-zinc-900 text-xs"
                  />
                </label>

                <label className="flex items-center gap-1">
                  <span className="text-[11px] text-zinc-600">나뭇가지</span>
                  <Input
                    type="number"
                    min={0}
                    disabled={row.payment_mode === "leaves_only"}
                    value={row.payment_mode === "leaves_only" ? 0 : row.price_branches}
                    onChange={(e) =>
                      updateField(row.animal_key, {
                        price_branches: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="h-8 w-20 border-zinc-900 text-xs"
                  />
                </label>

                <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.is_active}
                    onChange={(e) =>
                      updateField(row.animal_key, {
                        is_active: e.target.checked,
                      })
                    }
                  />
                  노출
                </label>

                <Button
                  type="button"
                  size="sm"
                  disabled={savingKey === row.animal_key}
                  onClick={() => void handleSave(row)}
                  className="h-8 rounded-full bg-zinc-900 text-white text-xs px-3"
                >
                  <Save className="h-3 w-3 mr-1" />
                  {savedKey === row.animal_key
                    ? "저장됨"
                    : savingKey === row.animal_key
                      ? "저장 중..."
                      : "저장"}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
