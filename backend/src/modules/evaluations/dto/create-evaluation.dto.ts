import {
  IsString,
  IsNotEmpty,
  IsUUID,
  IsOptional,
  IsArray,
  ValidateNested,
  IsInt,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ScoreDto {
  @IsString()
  @IsNotEmpty()
  responseLabel!: string;

  @IsInt()
  @Min(1)
  @Max(10)
  score!: number;
}

export class CreateEvaluationDto {
  @IsUUID()
  blindPresentationId!: string;

  @IsString()
  @IsNotEmpty()
  bestResponseLabel!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScoreDto)
  scores?: ScoreDto[];
}
