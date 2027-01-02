import { z } from "zod";
import { BadRequestError, NotFoundError } from "../lib/errors";
import { logger } from "../lib/logger";
import { collectSharedIds } from "../lib/shared-blocks";
import { savedTemplateRepository } from "../repository/savedTemplateRepository";
import { sharedBlockRepository } from "../repository/sharedBlockRepository";
import { componentSchema, type Component } from "../types/page";

const components = z.array(componentSchema).min(1).max(200);

export const createTemplateSchema = z.object({
    name: z.string().trim().min(1).max(255),
    description: z.string().trim().max(1024).optional(),
    components,
});

export const updateTemplateSchema = z.object({ components });

const checkSharedBlocks = async (content: Component[], clientGuid: string) => {
    const ids = collectSharedIds(content);
    if ((await sharedBlockRepository.getByIds(ids, clientGuid)).length !== ids.length) {
        throw new BadRequestError("This template uses a shared block that does not exist");
    }
};

export const savedTemplateService = {
    list: (clientGuid: string) => savedTemplateRepository.list(clientGuid),

    create: async (input: z.infer<typeof createTemplateSchema>, clientGuid: string) => {
        await checkSharedBlocks(input.components, clientGuid);
        const row = await savedTemplateRepository.insert({
            clientGuid,
            name: input.name,
            description: input.description || null,
            components: input.components,
        });
        logger.info({ clientGuid, templateId: row.id }, "Template saved");
        return row;
    },

    update: async (id: string, input: z.infer<typeof updateTemplateSchema>, clientGuid: string) => {
        await checkSharedBlocks(input.components, clientGuid);
        const row = await savedTemplateRepository.update(id, clientGuid, input);
        if (!row) throw new NotFoundError("Template not found");
        logger.info({ clientGuid, templateId: id }, "Template updated");
        return row;
    },

    delete: async (id: string, clientGuid: string) => {
        if (!(await savedTemplateRepository.delete(id, clientGuid))) {
            throw new NotFoundError("Template not found");
        }
        logger.info({ clientGuid, templateId: id }, "Template deleted");
    },
};
