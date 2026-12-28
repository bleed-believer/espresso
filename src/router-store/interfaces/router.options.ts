export interface RouterOptions {
    path?: string;
    children: (new() => object)[];
}