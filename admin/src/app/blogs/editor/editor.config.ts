import type { IUploader, IUploaderAnswer, IUploaderData } from 'jodit/types';

export const config = {
    height: 300,
    width: "100%",
    pasteCode: {
      highlightLib: {
        langUrl: (lang) =>
          `https://cdnjs.cloudflare.com/ajax/libs/prism/1.1.0/components/prism-${lang}.js`,
      },
    },
    placeholder: "Type your content here...",
    toolbar: true,
    allowResizeTags: ["img", "iframe", "table", "jodit"],
    resizer: {
      showSize: true,
      hideSizeTimeout: 1000,
      forImageChangeAttributes: true,
      min_width: 10,
      min_height: 10,
      useAspectRatio: new Set(["img"]),
    },
    uploader: {
      insertImageAsBase64URI: true,
      forImageChangeAttributes: true,
      imagesExtensions: ["jpg", "png", "jpeg", "gif"],
      headers: null,
      data: null,

      filesVariableName(i: number): string {
        return `files[${i}]`;
      },

      withCredentials: false,
      pathVariableName: "path",

      format: "json",

      method: "POST",

      prepareData(this: IUploader, formData: FormData) {
        return formData;
      },

      isSuccess(this: IUploader, resp: IUploaderAnswer): boolean {
        return resp.success;
      },

      getMessage(this: IUploader, resp: IUploaderAnswer) {
        return resp.data.messages !== undefined
          ? resp.data.messages.join(" ")
          : "";
      },

      /**
       * @see [[IUploader.processFileName]]
       */
      processFileName(
        this: IUploader,
        key: string,
        file: File,
        name: string
      ): [string, File, string] {
        return [key, file, name];
      },

      process(this: IUploader, resp: IUploaderAnswer): IUploaderData {
        return resp.data;
      },

      error(this: IUploader, e: Error) {
        this.j.message.error(e.message, 4000);
      },

      getDisplayName(
        this: IUploader,
        baseurl: string,
        filename: string
      ): string {
        return baseurl + filename;
      },

      defaultHandlerSuccess(this: IUploader, resp: IUploaderData) {
        const j: any = this.j || this;

        // if (!isJoditObject(j)) {
        // 	return;
        // }

        if (resp.files && resp.files.length) {
          resp.files.forEach((filename, index: number) => {
            const [tagName, attr]: string[] =
              resp.isImages && resp.isImages[index]
                ? ["img", "src"]
                : ["a", "href"];

            const elm = j.createInside.element(tagName);

            elm.setAttribute(attr, resp.baseurl + filename);

            if (tagName === "a") {
              elm.textContent = j.o.uploader.getDisplayName.call(
                this,
                resp.baseurl,
                filename
              );
            }

            if (tagName === "img") {
              j.s.insertImage(
                elm as HTMLImageElement,
                null,
                j.o.imageDefaultWidth
              );
            } else {
              j.s.insertNode(elm);
            }
          });
        }
      },

      defaultHandlerError(this: IUploader, e: Error) {
        this.j.message.error(e.message);
      },

      contentType(this: IUploader, requestData: any) {
        return (this.ow as any).FormData !== undefined &&
          typeof requestData !== "string"
          ? false
          : "application/x-www-form-urlencoded; charset=UTF-8";
      },
    },
    imageeditor: {
      crop: true,
      resize: true,
      resizeUseRatio: true,
      resizeMinWidth: 20,
      resizeMinHeight: 20,
      cropUseRatio: true,
      cropDefaultWidth: "70%",
      cropDefaultHeight: "70%",
    },
  };