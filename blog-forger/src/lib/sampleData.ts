import type { CollectionRecord } from "@/lib/api/types";
import type { DataContext, DataEntryView } from "@/components/blog-builder/schema";

import type { Recipe } from "@/lib/recipe";

const PLACEHOLDER_STEP_IMAGE =
  "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600";
const PLACEHOLDER_IMAGE =
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=800";

/** A realistic recipe shown in the builder when no real recipe is available. */
export const SAMPLE_RECIPE: Recipe = {
  intro:
    "Чудесно основно ястие както за специални случаи, така и за спокойни семейни вечери. Без ориз, с много аромат.",
  prepMinutes: 20,
  cookMinutes: 45,
  servings: "4 порции",
  ingredientGroups: [
    {
      title: "",
      items: [
        "500 г телешка кайма",
        "2 големи глави лук",
        "1 морков",
        "2 с.л. доматено пюре",
        "3 с.л. зехтин",
        "сол и черен пипер на вкус",
      ],
    },
    { title: "За поднасяне", items: ["1/2 връзка пресен магданоз", "кисело мляко"] },
  ],
  stepGroups: [
    {
      title: "",
      steps: [
        {
          text: "Обелете лука и го сварете целите глави за 8-10 минути, докато омекнат. Отделете люспите внимателно.",
          image: PLACEHOLDER_STEP_IMAGE,
        },
        { text: "Запържете ситно нарязания морков и остатъка от лука, добавете каймата и доматеното пюре и подправете." },
        { text: "Напълнете люспите с плънката, подредете ги в тава и печете на 190°C за около 35 минути." },
      ],
    },
  ],
  notes: "Може да приготвите плънката предния ден и да я съхраните в хладилник.",
  videoUrl: "https://www.youtube.com/watch?v=sample",
  introPhotos: [],
  ingredientPhotos: [],
  photos: [PLACEHOLDER_STEP_IMAGE],
  tags: ["lowcarb"],
};

const sampleFieldValue = (
  type: string,
  options?: { label: string; value: string }[],
  listItemFields?: { key: string }[]
): unknown => {
  switch (type) {
    case "text":
      return "Sample text";
    case "textarea":
      return "A short sample description used for preview.";
    case "richtext":
      return "<p>This is <strong>sample</strong> rich text content for previewing the template.</p>";
    case "number":
      return 10;
    case "image":
      return PLACEHOLDER_IMAGE;
    case "boolean":
      return true;
    case "select":
      return options?.[0]?.value ?? "";
    case "recipe":
      return SAMPLE_RECIPE;
    case "date":
      return new Date().toISOString().slice(0, 10);
    case "list":
      if (listItemFields && listItemFields.length) {
        const item: Record<string, unknown> = {};
        for (const f of listItemFields) item[f.key] = "Sample";
        return [item, { ...item }];
      }
      return [{ text: "Sample item one" }, { text: "Sample item two" }];
    default:
      return "";
  }
};

/**
 * Builds a synthetic data context so template pages can be previewed against
 * realistic (placeholder) entry content in the builder.
 */
export const buildSampleContext = (
  collection: CollectionRecord
): DataContext => {
  const data: Record<string, unknown> = {};
  for (const field of collection.fields) {
    data[field.key] = sampleFieldValue(field.type, field.options, field.listItemFields);
  }
  if (data.image === undefined) data.image = PLACEHOLDER_IMAGE;

  const imageField =
    collection.fields.find((f) => f.type === "image")?.key ?? "image";

  const entry: DataEntryView = {
    id: "sample",
    slug: "sample-entry",
    title: `Sample ${collection.name}`,
    excerpt: "This is a sample excerpt shown while editing the template.",
    data,
    categories: [{ id: "sample-cat", slug: "sample", name: "Sample category" }],
    publishedOn: new Date().toISOString(),
    url: `/${collection.basePath}/sample-entry`,
  };

  return {
    entry,
    collection: {
      slug: collection.slug,
      name: collection.name,
      namePlural: collection.namePlural,
      basePath: collection.basePath,
      categoryBasePath: collection.categoryBasePath,
      imageField,
    },
    page: 1,
  };
};
