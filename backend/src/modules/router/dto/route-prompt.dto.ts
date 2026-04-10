import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class RoutePromptDto {
  @IsString()
  @IsNotEmpty()
  content!: string;

  @IsOptional()
  @IsString()
  imageBase64?: string;

  @IsOptional()
  @IsString()
  category?: string;
}
